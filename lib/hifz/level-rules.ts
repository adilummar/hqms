// Pure Hifz level rules and labels (safe for client components). See lib/hifz/levels.ts.

export type HifzLevel = "sub_junior" | "junior" | "senior";

export const HIFZ_LEVELS: HifzLevel[] = ["sub_junior", "junior", "senior"];

export const HIFZ_LEVEL_LABEL: Record<HifzLevel, string> = {
  sub_junior: "Sub-Junior",
  junior: "Junior",
  senior: "Senior",
};

export const HIFZ_LEVELS_KEY = "hifz_levels";

export interface HifzLevelPeriod {
  /** YYYY-MM-DD — this Sub-Junior batch applies to exams on/after this date */
  from: string;
  subJuniorBatch: number;
}

export interface HifzLevelConfig {
  periods: HifzLevelPeriod[];
  /** studentId → batch number the student is ranked with */
  overrides: Record<string, number>;
}

export const EMPTY_LEVEL_CONFIG: HifzLevelConfig = { periods: [], overrides: {} };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse/validate a stored or submitted config. Invalid parts are dropped, never thrown. */
export function parseLevelConfig(raw: unknown): HifzLevelConfig {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try { v = JSON.parse(raw); } catch { return { ...EMPTY_LEVEL_CONFIG, overrides: {} }; }
  }
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const periods = (Array.isArray(o.periods) ? o.periods : [])
    .filter((p): p is HifzLevelPeriod =>
      !!p && typeof p === "object" &&
      typeof (p as HifzLevelPeriod).from === "string" && DATE_RE.test((p as HifzLevelPeriod).from) &&
      Number.isInteger((p as HifzLevelPeriod).subJuniorBatch) && (p as HifzLevelPeriod).subJuniorBatch > 0)
    .map((p) => ({ from: p.from, subJuniorBatch: p.subJuniorBatch }))
    .sort((a, b) => a.from.localeCompare(b.from));
  const overrides: Record<string, number> = {};
  if (o.overrides && typeof o.overrides === "object") {
    for (const [k, n] of Object.entries(o.overrides as Record<string, unknown>)) {
      if (typeof n === "number" && Number.isInteger(n) && n > 0) overrides[k] = n;
    }
  }
  return { periods, overrides };
}

/**
 * Sub-Junior batch number in force on `date`: the latest period starting on/before it.
 * Before the first period → the first period. No periods at all → the newest batch.
 */
export function subJuniorBatchOn(config: HifzLevelConfig, date: string, newestBatch: number | null): number | null {
  if (config.periods.length === 0) return newestBatch;
  let pick = config.periods[0].subJuniorBatch;
  for (const p of config.periods) if (p.from <= date) pick = p.subJuniorBatch;
  return pick;
}

/** Level of a batch, given the Sub-Junior batch. null when the batch or the reference is unknown. */
export function levelForBatch(batch: number | null | undefined, subJuniorBatch: number | null): HifzLevel | null {
  if (batch == null || subJuniorBatch == null) return null;
  if (batch >= subJuniorBatch) return "sub_junior"; // newer than the reference = also a first-year
  if (batch === subJuniorBatch - 1) return "junior";
  return "senior";
}

export const todayStr = () => new Date().toISOString().split("T")[0];
