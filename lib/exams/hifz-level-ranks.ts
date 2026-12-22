// Hifz exam ranking by level (Sub-Junior / Junior / Senior). Plain server module.
//
// Two ranks per student, both only against students of the SAME level:
//   - levelRank  (the main rank): across ALL Hifz classes in the exam — compared by percentage,
//                 so classes with different subject totals are compared fairly;
//   - classRank: within the student's own Hifz class — by total marks.
// Ranking pool: every student with at least one mark row in the Hifz session (results are a
// historical record, so students who left later still keep their place). Ties share a rank
// and the next score takes the next number (1, 2, 2, 3). Students with no level (no batch) are not ranked.
import { db } from "@/lib/db";
import { examSessions, examMarks, examinations } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { rankOf } from "@/lib/ranking";
import { loadStudentLevels, todayStr, type HifzLevel } from "@/lib/hifz/levels";

export interface HifzLevelRank {
  studentId: string;
  classId: string;
  level: HifzLevel | null;
  total: number;
  max: number;
  /** 0–100 */
  percentage: number;
  levelRank: number | null;
  levelOutOf: number | null;
  classRank: number | null;
  classOutOf: number | null;
}

export interface ScoreRow {
  studentId: string;
  classId: string;
  level: HifzLevel | null;
  total: number;
  max: number;
}

/** Pure ranking step (exported for tests). */
export function rankByLevel(rows: ScoreRow[]): Map<string, HifzLevelRank> {
  const out = new Map<string, HifzLevelRank>();
  const pct = (r: ScoreRow) => (r.max > 0 ? (r.total / r.max) * 100 : 0);
  for (const r of rows) {
    const p = pct(r);
    if (!r.level) {
      out.set(r.studentId, { ...r, percentage: p, levelRank: null, levelOutOf: null, classRank: null, classOutOf: null });
      continue;
    }
    const sameLevel = rows.filter((x) => x.level === r.level);
    const sameClass = sameLevel.filter((x) => x.classId === r.classId);
    out.set(r.studentId, {
      ...r,
      percentage: p,
      levelRank: rankOf(p, sameLevel.map(pct)),
      levelOutOf: sameLevel.length,
      classRank: rankOf(r.total, sameClass.map((x) => x.total)),
      classOutOf: sameClass.length,
    });
  }
  return out;
}

/** The date levels are judged on for an exam session: session start → examination start → today. */
export async function levelDateForSession(sessionId: string): Promise<string> {
  const [row] = await db
    .select({ s: examSessions.startDate, e: examinations.startDate })
    .from(examSessions)
    .leftJoin(examinations, eq(examinations.id, examSessions.examinationId))
    .where(eq(examSessions.id, sessionId));
  return row?.s ?? row?.e ?? todayStr();
}

/** Ranks for every student with marks in a Hifz exam session. Empty map for non-Hifz sessions. */
export async function computeHifzLevelRanks(sessionId: string): Promise<Map<string, HifzLevelRank>> {
  const session = await db.query.examSessions.findFirst({
    where: eq(examSessions.id, sessionId),
    with: { subjects: true },
  });
  if (!session || session.track !== "hifz" || session.subjects.length === 0) return new Map();

  const subjectById = new Map(session.subjects.map((s) => [s.id, s]));
  const marks = await db.select().from(examMarks).where(inArray(examMarks.examSubjectId, [...subjectById.keys()]));

  // Each student's class = the class of the subjects they have marks in.
  const byStudent = new Map<string, { classId: string; total: number }>();
  for (const m of marks) {
    const sub = subjectById.get(m.examSubjectId)!;
    const cur = byStudent.get(m.studentId) ?? { classId: sub.classId, total: 0 };
    if (sub.classId !== cur.classId) continue; // never mix two classes' subjects
    cur.total += m.isAbsent ? 0 : Number(m.marksObtained ?? 0);
    byStudent.set(m.studentId, cur);
  }
  const maxByClass = new Map<string, number>();
  for (const s of session.subjects) maxByClass.set(s.classId, (maxByClass.get(s.classId) ?? 0) + s.totalMarks);

  const levels = await loadStudentLevels([...byStudent.keys()], await levelDateForSession(sessionId));
  const rows: ScoreRow[] = [...byStudent].map(([studentId, v]) => ({
    studentId,
    classId: v.classId,
    level: levels.get(studentId)?.level ?? null,
    total: Math.round(v.total * 100) / 100,
    max: maxByClass.get(v.classId) ?? 0,
  }));
  return rankByLevel(rows);
}
