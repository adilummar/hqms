// Hifz levels: Sub-Junior (1st year), Junior (2nd year), Senior (3rd year and above).
//
// A student's level comes from their batch (the permanent admission cohort):
//   - one batch number is the "Sub-Junior batch" (the newest intake by default),
//   - the batch just before it is Junior,
//   - every older batch is Senior.
// Admins move everyone up a year by changing the Sub-Junior batch (Settings → Hifz Levels).
// Changes are stored with an "effective from" date, so older exams keep the levels they had.
//
// Per-student exceptions (a repeater, a late joiner) are stored as "rank this student with
// batch N" rather than a fixed level, so the exception moves up with that batch every year.
//
// Stored as JSON in the settings table (key HIFZ_LEVELS_KEY), so no schema change is needed.
import { db } from "@/lib/db";
import { settings, students, batches } from "@/lib/db/schema";
import { eq, inArray, desc } from "drizzle-orm";
import { HIFZ_LEVELS_KEY, parseLevelConfig, subJuniorBatchOn, levelForBatch, type HifzLevel, type HifzLevelConfig } from "@/lib/hifz/level-rules";

export * from "@/lib/hifz/level-rules";

export async function loadLevelConfig(): Promise<HifzLevelConfig> {
  const [row] = await db.select().from(settings).where(eq(settings.key, HIFZ_LEVELS_KEY));
  return row ? parseLevelConfig(row.value) : { periods: [], overrides: {} };
}

export async function newestBatchNumber(): Promise<number | null> {
  const [row] = await db.select({ n: batches.batchNumber }).from(batches).orderBy(desc(batches.batchNumber)).limit(1);
  return row?.n ?? null;
}

export interface StudentLevelInfo {
  level: HifzLevel | null;
  /** the student's own batch number (null = no batch set) */
  batch: number | null;
  /** batch number used for the level (override or own batch) */
  rankedWithBatch: number | null;
  overridden: boolean;
}

/** Levels of many students on a date (an exam's date, or today), in two queries. */
export async function loadStudentLevels(studentIds: string[], date: string): Promise<Map<string, StudentLevelInfo>> {
  const out = new Map<string, StudentLevelInfo>();
  if (studentIds.length === 0) return out;
  const [config, newest, rows] = await Promise.all([
    loadLevelConfig(),
    newestBatchNumber(),
    db
      .select({ id: students.id, batch: batches.batchNumber })
      .from(students)
      .leftJoin(batches, eq(batches.id, students.batchId))
      .where(inArray(students.id, [...new Set(studentIds)])),
  ]);
  const ref = subJuniorBatchOn(config, date, newest);
  for (const r of rows) {
    const override = config.overrides[r.id];
    const rankedWith = override ?? r.batch ?? null;
    out.set(r.id, {
      level: levelForBatch(rankedWith, ref),
      batch: r.batch ?? null,
      rankedWithBatch: rankedWith,
      overridden: override !== undefined,
    });
  }
  return out;
}

