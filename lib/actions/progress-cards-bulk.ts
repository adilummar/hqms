"use server";

// Bulk / PDF progress cards. Admin only (requireAdmin on every action, ids re-verified
// server-side). Cards come from the SAME service as the on-screen card
// (buildProgressCardsBatch); PDFs are rendered on the server in small batches so a large class
// never runs as one long request, and every student gets an explicit success/failure result.
import { z } from "zod";
import { db } from "@/lib/db";
import { classes, enrollments, examinations, examMarks, examSubjects, examSessions, examHifzResults, students, studentAnnualHifzTargets } from "@/lib/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth/helpers";
import {
  buildProgressCardsBatch,
  formatJuzAmount,
  type ProgressCardOverrides,
  type ProgressCardResult,
} from "@/lib/exams/progress-card";
import { renderProgressCardPdf } from "@/lib/exams/progress-card-pdf";
import { cardFileStem } from "@/lib/exams/progress-card-view";
import { getHifzResults, saveHifzResults, validateJuz, HIFZ_MIGRATION_MSG } from "@/lib/exams/hifz-results";
import { loadCardTeachers, saveCardTeacher } from "@/lib/exams/card-teachers";
import { logActivity } from "@/lib/actions/activity";

const MAX_BATCH = 8;

export interface BulkRosterRow {
  id: string;
  admissionNumber: string;
  name: string;
  className: string;
  /** Ready = the student has marks (or Hifz results) in this exam for this class's track */
  ready: boolean;
  /** Hifz classes only: "Juz to be obtained" stored for this exam ("" = not recorded) */
  toBeObtained?: string;
  /** Hifz classes only: the student's annual Hifz target, offered as a suggestion ("" = none) */
  suggestedToBeObtained?: string;
}

export interface BulkRosterHifz {
  /** Juz values can be saved to the exam (false when results are published or the table is missing) */
  canSave: boolean;
  reason: string | null;
}

/** A class printed on the roster's cards, with the teacher name that will be printed for it. */
export interface CardTeacherRow {
  classId: string;
  className: string;
  track: "school" | "madrasa" | "hifz";
  /** Entered for this exam, else the assigned tutor ("" = neither) */
  name: string;
}

/** "" or a Juz amount 0–30 in whole/half steps */
const juzString = z
  .string()
  .trim()
  .max(10)
  .refine((v) => v === "" || (Number.isFinite(Number(v)) && validateJuz("Juz to be obtained", Number(v)) === null), {
    message: "Juz to be obtained must be between 0 and 30, in whole or half Juz (e.g. 19 or 19.5)",
  });

export interface RenderedCard {
  studentId: string;
  ok: boolean;
  fileStem?: string;
  /** base64 PDF */
  pdf?: string;
  error?: string;
}

/** Proves the class takes part in this examination (has subjects in the exam session of its own track). */
async function verifyClassInExam(examinationId: string, classId: string) {
  const cls = await db.query.classes.findFirst({ where: eq(classes.id, classId) });
  if (!cls) return { ok: false as const, error: "Class not found" };
  const [row] = await db
    .select({ sessionId: examSessions.id })
    .from(examSessions)
    .innerJoin(examSubjects, eq(examSubjects.examSessionId, examSessions.id))
    .where(and(eq(examSessions.examinationId, examinationId), eq(examSessions.track, cls.track), eq(examSubjects.classId, classId)))
    .limit(1);
  if (!row) return { ok: false as const, error: "This class has no subjects in the selected examination" };
  return { ok: true as const, cls, sessionId: row.sessionId };
}

async function activeClassStudentIds(classId: string): Promise<string[]> {
  const rows = await db
    .select({ id: enrollments.studentId })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "active"), eq(students.status, "active")));
  return [...new Set(rows.map((r) => r.id))];
}

/** The Hifz, Madrasa and School classes that appear on these students' cards. */
async function cardTeacherRows(examinationId: string, studentIds: string[]): Promise<CardTeacherRow[]> {
  if (studentIds.length === 0) return [];
  const [marked, hifz, entered] = await Promise.all([
    db
      .selectDistinct({ id: examSubjects.classId })
      .from(examMarks)
      .innerJoin(examSubjects, eq(examSubjects.id, examMarks.examSubjectId))
      .innerJoin(examSessions, eq(examSessions.id, examSubjects.examSessionId))
      .where(and(eq(examSessions.examinationId, examinationId), inArray(examMarks.studentId, studentIds))),
    db
      .selectDistinct({ id: classes.id })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(and(inArray(enrollments.studentId, studentIds), eq(enrollments.status, "active"), eq(classes.track, "hifz"))),
    loadCardTeachers(examinationId),
  ]);
  const ids = [...new Set([...marked, ...hifz].map((r) => r.id))];
  if (ids.length === 0) return [];
  const rows = await db.query.classes.findMany({ where: inArray(classes.id, ids), with: { tutor: true }, orderBy: [asc(classes.name)] });
  const order = { hifz: 0, madrasa: 1, school: 2 };
  return rows
    .map((c) => ({ classId: c.id, className: c.name, track: c.track, name: entered.get(c.id) ?? c.tutor?.username?.trim() ?? "" }))
    .sort((a, b) => order[a.track] - order[b.track] || a.className.localeCompare(b.className, undefined, { numeric: true }));
}

const saveTeachersSchema = z.object({
  examinationId: z.string().uuid(),
  teachers: z.array(z.object({ classId: z.string().uuid(), name: z.string().trim().max(100, "Teacher name is too long (max 100 letters)") })).min(1).max(50),
});

/** Saves class teacher / mentor names for this exam's progress cards. An empty name goes back to the assigned tutor. */
export async function saveCardTeachers(input: unknown) {
  const session = await requireAdmin();
  const p = saveTeachersSchema.safeParse(input);
  if (!p.success) return { success: false as const, error: p.error.issues[0]?.message ?? "Invalid request" };
  const { examinationId, teachers } = p.data;
  const ids = [...new Set(teachers.map((t) => t.classId))];
  const [exam, found] = await Promise.all([
    db.query.examinations.findFirst({ where: eq(examinations.id, examinationId), columns: { id: true } }),
    db.select({ id: classes.id }).from(classes).where(inArray(classes.id, ids)),
  ]);
  if (!exam) return { success: false as const, error: "Examination not found" };
  if (found.length !== ids.length) return { success: false as const, error: "Class not found" };
  for (const t of teachers) await saveCardTeacher(examinationId, t.classId, t.name);
  await logActivity(session.user.id, "exam.card_teachers_saved", "examination", examinationId, { classIds: ids });
  return { success: true as const };
}

const rosterSchema = z.object({ examinationId: z.string().uuid(), classId: z.string().uuid() });

export async function getBulkProgressCardRoster(input: unknown) {
  await requireAdmin();
  const p = rosterSchema.safeParse(input);
  if (!p.success) return { success: false as const, error: "Invalid selection" };
  const { examinationId, classId } = p.data;

  const v = await verifyClassInExam(examinationId, classId);
  if (!v.ok) return { success: false as const, error: v.error };

  const ids = await activeClassStudentIds(classId);
  const isHifz = v.cls.track === "hifz";
  let hifz: BulkRosterHifz | null = null;
  if (isHifz) {
    const sess = await db.query.examSessions.findFirst({ where: eq(examSessions.id, v.sessionId), columns: { resultStatus: true } });
    hifz =
      sess?.resultStatus === "published"
        ? { canSave: false, reason: "Hifz results are published, so the Juz values are used on these cards only and are not saved." }
        : { canSave: true, reason: null };
  }
  if (ids.length === 0) return { success: true as const, rows: [] as BulkRosterRow[], className: v.cls.name, track: v.cls.track, hifz, teachers: [] as CardTeacherRow[] };

  const [studentRows, subjects] = await Promise.all([
    db.select().from(students).where(inArray(students.id, ids)),
    db.select({ id: examSubjects.id }).from(examSubjects).where(and(eq(examSubjects.examSessionId, v.sessionId), eq(examSubjects.classId, classId))),
  ]);
  const subjectIds = subjects.map((s) => s.id);
  const [marked, hifzRows] = await Promise.all([
    subjectIds.length
      ? db.selectDistinct({ studentId: examMarks.studentId }).from(examMarks).where(and(inArray(examMarks.examSubjectId, subjectIds), inArray(examMarks.studentId, ids)))
      : Promise.resolve([] as { studentId: string }[]),
    v.cls.track === "hifz"
      ? db.select({ studentId: examHifzResults.studentId }).from(examHifzResults).where(and(eq(examHifzResults.examSessionId, v.sessionId), inArray(examHifzResults.studentId, ids))).catch(() => [])
      : Promise.resolve([] as { studentId: string }[]),
  ]);
  const ready = new Set([...marked.map((m) => m.studentId), ...hifzRows.map((h) => h.studentId)]);

  // Hifz: stored "Juz to be obtained" for this exam, plus the annual target as a suggestion
  const storedObtain = new Map<string, string>();
  const suggested = new Map<string, string>();
  if (isHifz) {
    const stored = await getHifzResults(v.sessionId, ids);
    if (!stored.ready) hifz = { canSave: false, reason: HIFZ_MIGRATION_MSG };
    for (const r of stored.rows) if (r.juzToObtain !== null) storedObtain.set(r.studentId, formatJuzAmount(r.juzToObtain));
    const exam = await db.query.examinations.findFirst({ where: eq(examinations.id, examinationId), columns: { academicYearId: true } });
    if (exam) {
      const targets = await db
        .select({ studentId: studentAnnualHifzTargets.studentId, amount: studentAnnualHifzTargets.targetJuzAmount })
        .from(studentAnnualHifzTargets)
        .where(and(inArray(studentAnnualHifzTargets.studentId, ids), eq(studentAnnualHifzTargets.academicYearId, exam.academicYearId)));
      for (const t of targets) suggested.set(t.studentId, formatJuzAmount(Number(t.amount)));
    }
  }

  const rows: BulkRosterRow[] = studentRows
    .map((s) => ({
      id: s.id,
      admissionNumber: s.admissionNumber ?? s.studentCode,
      name: `${s.firstName} ${s.lastName ?? ""}`.trim(),
      className: v.cls.name,
      ready: ready.has(s.id),
      ...(isHifz ? { toBeObtained: storedObtain.get(s.id) ?? "", suggestedToBeObtained: suggested.get(s.id) ?? "" } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const teachers = await cardTeacherRows(examinationId, ids);
  return { success: true as const, rows, className: v.cls.name, track: v.cls.track, hifz, teachers };
}

async function renderCards(
  examinationId: string,
  studentIds: string[],
  overrides: ProgressCardOverrides,
  perStudentObtain: Record<string, string> = {}
): Promise<RenderedCard[]> {
  // Students sharing the same typed "Juz to be obtained" are built together (one batch per value)
  const groups = new Map<string, string[]>();
  for (const id of studentIds) {
    const key = perStudentObtain[id]?.trim() ?? "";
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }
  const cards = new Map<string, ProgressCardResult>();
  for (const [obtain, groupIds] of groups) {
    const built = await buildProgressCardsBatch(examinationId, groupIds, obtain ? { ...overrides, toBeObtained: obtain } : overrides);
    for (const [k, val] of built) cards.set(k, val);
  }
  const out: RenderedCard[] = [];
  for (const id of studentIds) {
    const res = cards.get(id);
    if (!res || !res.success) {
      out.push({ studentId: id, ok: false, error: res && !res.success ? res.error : "Card could not be built" });
      continue;
    }
    try {
      const pdf = await renderProgressCardPdf([res.data]);
      out.push({ studentId: id, ok: true, fileStem: cardFileStem(res.data.admissionNumber, res.data.studentName), pdf: pdf.toString("base64") });
    } catch (err) {
      console.error("[progress-card pdf]", id, err);
      out.push({ studentId: id, ok: false, error: "PDF could not be generated" });
    }
  }
  return out;
}

const renderSchema = z.object({
  examinationId: z.string().uuid(),
  classId: z.string().uuid(),
  studentIds: z.array(z.string().uuid()).min(1).max(MAX_BATCH),
  /** Hifz classes: "Juz to be obtained" typed per student for these cards */
  toBeObtained: z.record(z.string().uuid(), juzString).optional(),
});

/** One small batch of a class's cards. The client calls this repeatedly and shows progress. */
export async function renderClassProgressCards(input: unknown) {
  await requireAdmin();
  const p = renderSchema.safeParse(input);
  if (!p.success) return { success: false as const, error: p.error.issues[0]?.message ?? `Invalid request (max ${MAX_BATCH} students per batch)` };
  const { examinationId, classId, studentIds, toBeObtained } = p.data;

  const v = await verifyClassInExam(examinationId, classId);
  if (!v.ok) return { success: false as const, error: v.error };

  // Class ownership: only active students of THIS class can be rendered through this action
  const allowed = new Set(await activeClassStudentIds(classId));
  const wanted = [...new Set(studentIds)];
  const results: RenderedCard[] = [];
  const ok = wanted.filter((id) => allowed.has(id));
  for (const id of wanted) if (!allowed.has(id)) results.push({ studentId: id, ok: false, error: "Student is not in this class" });
  const obtain = v.cls.track === "hifz" ? toBeObtained ?? {} : {};
  results.push(...(await renderCards(examinationId, ok, {}, obtain)));
  return { success: true as const, results };
}

const saveObtainSchema = z.object({
  examinationId: z.string().uuid(),
  classId: z.string().uuid(),
  values: z.array(z.object({ studentId: z.string().uuid(), toBeObtained: juzString })).min(1).max(500),
});

/**
 * Saves "Juz to be obtained" for many students of ONE Hifz class to this exam's Hifz results,
 * keeping each student's stored "Juz memorized" and remarks. Admin only; refuses students
 * outside the class and published (locked) results.
 */
export async function saveBulkJuzToBeObtained(input: unknown) {
  const session = await requireAdmin();
  const p = saveObtainSchema.safeParse(input);
  if (!p.success) return { success: false as const, error: p.error.issues[0]?.message ?? "Invalid request" };
  const { examinationId, classId, values } = p.data;

  const v = await verifyClassInExam(examinationId, classId);
  if (!v.ok) return { success: false as const, error: v.error };
  if (v.cls.track !== "hifz") return { success: false as const, error: "Juz to be obtained applies to Hifz classes only" };

  const allowed = new Set(await activeClassStudentIds(classId));
  if (values.some((x) => !allowed.has(x.studentId))) return { success: false as const, error: "Some students are not in this class" };

  const stored = await getHifzResults(v.sessionId, values.map((x) => x.studentId));
  if (!stored.ready) return { success: false as const, error: HIFZ_MIGRATION_MSG };
  const byId = new Map(stored.rows.map((r) => [r.studentId, r]));

  const res = await saveHifzResults(
    v.sessionId,
    values.map((x) => {
      const prev = byId.get(x.studentId);
      return {
        studentId: x.studentId,
        juzToObtain: x.toBeObtained === "" ? null : Number(x.toBeObtained),
        juzMemorized: prev?.juzMemorized ?? null,
        remarks: prev?.remarks ?? null,
      };
    }),
    session.user.id
  );
  if (res.success) await logActivity(session.user.id, "exam.hifz_juz_saved", "exam_session", v.sessionId);
  return res;
}

const singleSchema = z.object({
  examinationId: z.string().uuid(),
  studentId: z.string().uuid(),
  overrides: z
    .object({
      toBeObtained: z.string().max(20).optional(),
      memorizedJuz: z.string().max(20).optional(),
      mentor: z.string().max(100).optional(),
      madrasaTeacher: z.string().max(100).optional(),
      schoolTeacher: z.string().max(100).optional(),
    })
    .optional(),
});

/** PDF of one card, with the same typed values the on-screen card was generated with. */
export async function renderSingleProgressCard(input: unknown) {
  await requireAdmin();
  const p = singleSchema.safeParse(input);
  if (!p.success) return { success: false as const, error: "Invalid request" };
  const exam = await db.query.examinations.findFirst({ where: eq(examinations.id, p.data.examinationId), columns: { id: true } });
  if (!exam) return { success: false as const, error: "Examination not found" };
  const [r] = await renderCards(p.data.examinationId, [p.data.studentId], p.data.overrides ?? {});
  return r.ok ? { success: true as const, card: r } : { success: false as const, error: r.error ?? "Failed" };
}
