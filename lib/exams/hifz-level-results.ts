// Rows for the Hifz results tables (one class, or all Hifz classes together), with level ranks.
// Plain server module; callers do their own authorisation.
import { db } from "@/lib/db";
import { examSessions, examMarks, students, classes } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { computeHifzLevelRanks } from "@/lib/exams/hifz-level-ranks";
import type { HifzLevel } from "@/lib/hifz/level-rules";

export interface HifzResultRowView {
  studentId: string;
  name: string;
  admissionNumber: string;
  className: string;
  level: HifzLevel | null;
  /** per subject name → "12.5" | "Abs" | "-" (class view only) */
  marks: Record<string, string>;
  total: number;
  max: number;
  percentage: number;
  passed: boolean;
  levelRank: number | null;
  levelOutOf: number | null;
  classRank: number | null;
  classOutOf: number | null;
}

export interface HifzResultsView {
  /** subject column names (class view only; empty for all-classes view) */
  subjectNames: string[];
  rows: HifzResultRowView[];
}

export async function getHifzLevelResults(sessionId: string, classId?: string): Promise<HifzResultsView> {
  const session = await db.query.examSessions.findFirst({
    where: eq(examSessions.id, sessionId),
    with: { subjects: true },
  });
  if (!session || session.track !== "hifz") return { subjectNames: [], rows: [] };

  const ranks = await computeHifzLevelRanks(sessionId);
  const entries = [...ranks.values()].filter((r) => !classId || r.classId === classId);
  if (entries.length === 0) return { subjectNames: [], rows: [] };

  const studentIds = entries.map((e) => e.studentId);
  const classIds = [...new Set(entries.map((e) => e.classId))];
  const [studentRows, classRows, marks] = await Promise.all([
    db.select().from(students).where(inArray(students.id, studentIds)),
    db.select({ id: classes.id, name: classes.name }).from(classes).where(inArray(classes.id, classIds)),
    db.select().from(examMarks).where(inArray(examMarks.examSubjectId, session.subjects.map((s) => s.id))),
  ]);
  const studentById = new Map(studentRows.map((s) => [s.id, s]));
  const className = new Map(classRows.map((c) => [c.id, c.name]));
  const markKey = new Map(marks.map((m) => [`${m.examSubjectId}|${m.studentId}`, m]));

  const subjectsOf = (cid: string) =>
    session.subjects.filter((s) => s.classId === cid).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const subjectNames = classId ? subjectsOf(classId).map((s) => s.name.trim()) : [];

  const rows = entries.map((e): HifzResultRowView => {
    const st = studentById.get(e.studentId);
    const subs = subjectsOf(e.classId);
    const cells: Record<string, string> = {};
    let passed = subs.length > 0;
    for (const s of subs) {
      const m = markKey.get(`${s.id}|${e.studentId}`);
      const v = m?.isAbsent ? 0 : Number(m?.marksObtained ?? 0);
      if (!m || m.isAbsent || m.marksObtained === null || v < s.passMarks) passed = false;
      cells[s.name.trim()] = m?.isAbsent ? "Abs" : m?.marksObtained == null ? "-" : String(v);
    }
    return {
      studentId: e.studentId,
      name: st ? `${st.firstName} ${st.lastName ?? ""}`.trim() : "Unknown",
      admissionNumber: st?.admissionNumber ?? st?.studentCode ?? "",
      className: className.get(e.classId) ?? "",
      level: e.level,
      marks: cells,
      total: e.total,
      max: e.max,
      percentage: Math.round(e.percentage * 10) / 10,
      passed,
      levelRank: e.levelRank,
      levelOutOf: e.levelOutOf,
      classRank: e.classRank,
      classOutOf: e.classOutOf,
    };
  });
  return { subjectNames, rows };
}
