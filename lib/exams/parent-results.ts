// Parent-facing exam results. Plain server-side module (NOT a Server Action file).
// Only tracks (exam_sessions) whose resultStatus is "published" are ever read; an
// unpublished track's subjects/marks are never queried. Callers must pass the studentId
// of the logged-in parent's own child (getParentStudentId). This module never builds the
// internal progress card.
import { db } from "@/lib/db";
import { examinations, examMarks, enrollments } from "@/lib/db/schema";
import { getHifzResults } from "@/lib/exams/hifz-results";
import { computeHifzLevelRanks } from "@/lib/exams/hifz-level-ranks";
import type { HifzLevel } from "@/lib/hifz/level-rules";
import { rankOf } from "@/lib/ranking";
import { and, eq, inArray } from "drizzle-orm";

export type ResultTrack = "hifz" | "madrasa" | "school";

export interface ParentResultSubject {
  name: string;
  maxMark: number;
  scored: number | "AB" | null;
  passed: boolean;
}

export interface ParentTrackResult {
  track: ResultTrack;
  /** Class the result belongs to ("" when unknown) */
  className: string;
  /** Hifz: the mentor; School / Madrasa: the class teacher. null when no tutor is assigned. */
  teacher: string | null;
  /** 1 = top of the class. null when there are no marks to rank. */
  rank: number | null;
  /** Number of students ranked in the class (those with marks). */
  rankOutOf: number | null;
  /** hifz only — Sub-Junior / Junior / Senior; rank/rankOutOf are then within this level across all Hifz classes */
  level?: HifzLevel | null;
  /** hifz only — rank within the class among students of the same level */
  classRank?: number | null;
  classRankOutOf?: number | null;
  /** PASS only when every subject has a mark at or above its pass mark; null when there are no subjects. */
  status: "PASS" | "FAILED" | null;
  subjects: ParentResultSubject[];
  totalMax: number;
  totalScored: number;
  hifz?: { memorizedJuz: string | null; toBeObtained: string | null; remarks: string | null };
}

export interface ParentExamResult {
  examName: string;
  tracks: ParentTrackResult[];
}

const TRACK_ORDER: ResultTrack[] = ["school", "madrasa", "hifz"];

/** Examinations that have at least one published track the student has subjects in. */
export async function listPublishedExamsForStudent(studentId: string) {
  const enr = await db.query.enrollments.findMany({ where: eq(enrollments.studentId, studentId) });
  const classIds = [...new Set(enr.map((e) => e.classId))];
  if (classIds.length === 0) return [];

  const exams = await db.query.examinations.findMany({
    with: { examSessions: { with: { subjects: true } } },
    orderBy: (e, { desc }) => [desc(e.createdAt)],
  });
  return exams.filter((ex) =>
    ex.examSessions.some(
      (s) => s.resultStatus === "published" && s.subjects.some((sub) => classIds.includes(sub.classId))
    )
  );
}

export async function getPublishedResultsForStudent(
  examinationId: string,
  studentId: string
): Promise<ParentExamResult | null> {
  const exam = await db.query.examinations.findFirst({
    where: eq(examinations.id, examinationId),
    with: { examSessions: { with: { subjects: true } } },
  });
  if (!exam) return null;

  const enr = await db.query.enrollments.findMany({
    where: eq(enrollments.studentId, studentId),
    with: { class: { with: { tutor: true } } },
  });
  const classIds = new Set(enr.map((e) => e.classId));
  const classById = new Map(enr.map((e) => [e.classId, e.class]));
  // Prefer the active Hifz enrolment for the mentor / Hifz class name
  const hifzClass = [...enr]
    .sort((a, b) => Number(b.status === "active") - Number(a.status === "active"))
    .find((e) => e.class?.track === "hifz")?.class;

  // Publication gate: unpublished sessions are dropped before any marks are read.
  const published = exam.examSessions.filter((s) => s.resultStatus === "published");

  const tracks: ParentTrackResult[] = [];
  for (const track of TRACK_ORDER) {
    const session = published.find((s) => s.track === track);
    if (!session) continue;

    const mine = session.subjects.filter((s) => classIds.has(s.classId));
    const subjectIds = mine.map((s) => s.id);
    const marks = subjectIds.length
      ? await db
          .select()
          .from(examMarks)
          .where(and(eq(examMarks.studentId, studentId), inArray(examMarks.examSubjectId, subjectIds)))
      : [];
    const byId = new Map(marks.map((m) => [m.examSubjectId, m]));

    // Only the class in which the student actually has marks for this track.
    const classId = mine.find((s) => byId.has(s.id))?.classId;
    const subjects = mine
      .filter((s) => s.classId === classId)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    let totalMax = 0;
    let totalScored = 0;
    const rows: ParentResultSubject[] = subjects.map((s) => {
      const m = byId.get(s.id);
      const scored = m?.isAbsent ? 0 : Number(m?.marksObtained ?? 0);
      totalMax += s.totalMarks;
      totalScored += scored;
      return {
        name: s.name.trim(),
        maxMark: s.totalMarks,
        scored: m?.isAbsent ? "AB" : m?.marksObtained == null ? null : scored,
        passed: !!m && !m.isAbsent && m.marksObtained !== null && scored >= s.passMarks,
      };
    });

    let hifz: ParentTrackResult["hifz"];
    if (track === "hifz") {
      const stored = (await getHifzResults(session.id, [studentId])).rows[0];
      const f = (n: number | null | undefined) => (n == null ? null : String(n));
      if (stored) {
        hifz = {
          memorizedJuz: f(stored.juzMemorized),
          toBeObtained: f(stored.juzToObtain),
          remarks: stored.remarks?.trim() || null,
        };
      }
    }

    if (rows.length === 0 && !hifz) continue;

    // Class + teacher: the class the marks belong to (Hifz with only Juz values → the Hifz class)
    const cls = (classId ? classById.get(classId) : undefined) ?? (track === "hifz" ? hifzClass : undefined);
    const tutorOf = (c: typeof cls) => c?.tutor?.username?.trim() || null;
    const teacher = track === "hifz" ? tutorOf(hifzClass) ?? tutorOf(cls) : tutorOf(cls);

    // Rank: same rule as the progress card: active classmates of this class (+ this student),
    // ranked by total over the class's subjects; students with no mark row at all are not ranked.
    let rank: number | null = null;
    let rankOutOf: number | null = null;
    let levelInfo: Pick<ParentTrackResult, "level" | "classRank" | "classRankOutOf"> = {};
    if (track === "hifz" && classId && subjects.length > 0) {
      // Hifz: rank within the student's level (Sub-Junior / Junior / Senior) across all Hifz classes.
      const lr = (await computeHifzLevelRanks(session.id)).get(studentId);
      rank = lr?.levelRank ?? null;
      rankOutOf = lr?.levelOutOf ?? null;
      levelInfo = { level: lr?.level ?? null, classRank: lr?.classRank ?? null, classRankOutOf: lr?.classOutOf ?? null };
    } else if (classId && subjects.length > 0) {
      const classSubjectIds = subjects.map((s) => s.id);
      const mates = await db
        .select({ studentId: enrollments.studentId })
        .from(enrollments)
        .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "active")));
      const pool = [...new Set([...mates.map((m) => m.studentId), studentId])];
      const poolMarks = await db
        .select({ studentId: examMarks.studentId, isAbsent: examMarks.isAbsent, marksObtained: examMarks.marksObtained })
        .from(examMarks)
        .where(and(inArray(examMarks.examSubjectId, classSubjectIds), inArray(examMarks.studentId, pool)));
      const totals = new Map<string, number>();
      for (const m of poolMarks) {
        totals.set(m.studentId, (totals.get(m.studentId) ?? 0) + (m.isAbsent ? 0 : Number(m.marksObtained ?? 0)));
      }
      const mine = totals.get(studentId);
      if (mine !== undefined) {
        rank = rankOf(mine, totals.values());
        rankOutOf = totals.size;
      }
    }

    tracks.push({
      track,
      className: cls?.name?.trim() ?? "",
      teacher,
      rank,
      rankOutOf,
      ...levelInfo,
      status: rows.length === 0 ? null : rows.every((r) => r.passed) ? "PASS" : "FAILED",
      subjects: rows,
      totalMax,
      totalScored: Math.round(totalScored * 100) / 100,
      hifz,
    });
  }

  return { examName: exam.name.trim(), tracks };
}
