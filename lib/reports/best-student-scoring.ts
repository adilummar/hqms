// Marks (points) configuration for the Best Student report.
// Stored as one JSON string in the `settings` table under BEST_STUDENT_SETTINGS_KEY.
// Until an admin saves a configuration the report shows raw metrics only.

export const BEST_STUDENT_SETTINGS_KEY = "best_student_scoring";
/** "true" | "false". Missing means on, so saving marks alone turns ranking on. */
export const BEST_STUDENT_ENABLED_KEY = "best_student_scoring_enabled";

export function isBestStudentScoringEnabled(value: string | null | undefined): boolean {
  return value !== "false";
}

export interface BestStudentScoring {
  /** Marks per Juz of study completed in the period */
  perJuz: number;
  /** Marks per 1% of attendance */
  perAttendancePercent: number;
  /** Marks per blue star */
  perBlueStar: number;
  /** Marks deducted per black star */
  perBlackStar: number;
  /** Marks deducted per school leave day */
  perSchoolLeave: number;
  /** Marks per completed holiday-tracker day */
  perHolidayCompleted: number;
}

export const DEFAULT_BEST_STUDENT_SCORING: BestStudentScoring = {
  perJuz: 10,
  perAttendancePercent: 0.5,
  perBlueStar: 2,
  perBlackStar: 2,
  perSchoolLeave: 1,
  perHolidayCompleted: 0.5,
};

export const BEST_STUDENT_FIELDS: {
  key: keyof BestStudentScoring;
  label: string;
  hint: string;
  step: string;
}[] = [
  { key: "perJuz", label: "Study: marks per Juz", hint: "Added for each Juz of Sabaq completed in the period", step: "0.1" },
  { key: "perAttendancePercent", label: "Attendance: marks per 1%", hint: "Multiplied by attendance % (e.g. 95% × this value)", step: "0.05" },
  { key: "perBlueStar", label: "Blue star: marks each", hint: "Added for every blue star", step: "0.1" },
  { key: "perBlackStar", label: "Black star: marks deducted each", hint: "Deducted for every black star (enter a positive number, 0 to ignore)", step: "0.1" },
  { key: "perSchoolLeave", label: "School leave: marks deducted per day", hint: "Deducted for each school leave day (enter a positive number, 0 to ignore)", step: "0.1" },
  { key: "perHolidayCompleted", label: "Holiday tracker: marks per completed day", hint: "Added for each completed holiday-tracker day", step: "0.1" },
];

export const MAX_MARK_VALUE = 10000;

function isValidMark(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= MAX_MARK_VALUE;
}

/** Returns null when no (valid) configuration has been saved yet. */
export function parseBestStudentScoring(value: string | null | undefined): BestStudentScoring | null {
  if (!value) return null;
  try {
    const o = JSON.parse(value) as Record<string, unknown>;
    const out = {} as BestStudentScoring;
    for (const f of BEST_STUDENT_FIELDS) {
      const n = o?.[f.key];
      if (!isValidMark(n)) return null;
      out[f.key] = n;
    }
    return out;
  } catch {
    return null;
  }
}

/** Validates untrusted input; returns an error message or the cleaned config. */
export function validateBestStudentScoring(
  input: unknown
): { ok: true; value: BestStudentScoring } | { ok: false; error: string } {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = {} as BestStudentScoring;
  for (const f of BEST_STUDENT_FIELDS) {
    const n = o[f.key];
    if (!isValidMark(n)) {
      return { ok: false, error: `${f.label}: enter a number between 0 and ${MAX_MARK_VALUE}` };
    }
    out[f.key] = n;
  }
  return { ok: true, value: out };
}

export interface ScoreInput {
  study: { juzEquivalent: number };
  attendance: { attendancePercentage: number };
  leave: { schoolLeaveDays: number; holidayTrackerCompleted: number };
  stars: { blue: number; black: number };
}

export function computeBestStudentMarks(row: ScoreInput, s: BestStudentScoring) {
  const study = row.study.juzEquivalent * s.perJuz;
  const attendance = row.attendance.attendancePercentage * s.perAttendancePercent;
  const stars = row.stars.blue * s.perBlueStar - row.stars.black * s.perBlackStar;
  const leave = row.leave.holidayTrackerCompleted * s.perHolidayCompleted - row.leave.schoolLeaveDays * s.perSchoolLeave;
  const total = study + attendance + stars + leave;
  return { study, attendance, stars, leave, total };
}
