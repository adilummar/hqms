// Measurements of the college's printed progress card, shared by the screen card and the PDF so
// both come out the same. Lengths are points on A4 (595 x 842); widths in tables are percentages.
import type { CardTrackData } from "@/lib/exams/progress-card";

export const COLOR = {
  green: "#2f6f48",
  line: "#2b2b2b",
  text: "#262626",
  label: "#2f6f48",
  studentLabel: "#33473a",
  gold: "#b9803a",
};

export const PAGE = { width: 595, minHeight: 841, padX: 51, padTop: 44, padBottom: 24 };

/** Row heights and type sizes. */
export const SIZE = {
  titleBar: 26, headBar: 23, row: 23.5, trackGap: 24,
  title: 16.5, head: 14, headDense: 10, label: 13.5, value: 13, valueDense: 12,
};

interface TrackLayout {
  /** label | value | Rank/Status | value */
  meta: [number, number, number, number];
  /** First column and TOTAL column of the marks table; subjects share the rest equally. */
  subjectLabel: number;
  total: number;
  /** Left indent of the first value column. */
  valueIndent: number;
  /** Rank/Status values: indented (Hifz) or centred (Madrasa, School). */
  centreRight: boolean;
}

export const TRACK_LAYOUT: Record<CardTrackData["track"], TrackLayout> = {
  hifz: { meta: [30, 23, 22.5, 24.5], subjectLabel: 30, total: 14.5, valueIndent: 18, centreRight: false },
  madrasa: { meta: [29, 37, 18, 16], subjectLabel: 33.5, total: 12, valueIndent: 26, centreRight: true },
  school: { meta: [28.5, 38.5, 17, 16], subjectLabel: 24, total: 15, valueIndent: 26, centreRight: true },
};

/** More subjects than this (e.g. 10 school subjects) → smaller type so headers never overlap. */
export const DENSE_ABOVE = 6;

// Montserrat SemiBold advance widths of A-Z, in em.
const CAP_WIDTH = [
  0.749, 0.761, 0.718, 0.826, 0.67, 0.637, 0.772, 0.81, 0.319, 0.527, 0.729, 0.599, 0.955,
  0.81, 0.842, 0.726, 0.842, 0.731, 0.629, 0.602, 0.789, 0.729, 1.144, 0.693, 0.661, 0.663,
];

/** Type size (pt) of a subject header: the normal size, or smaller when the name is wider than its column. */
export function subjectHeadSize(track: CardTrackData["track"], label: string, subjectCount: number): number {
  const normal = subjectCount > DENSE_ABOVE ? SIZE.headDense : SIZE.head;
  if (!/[A-Za-z]/.test(label)) return normal; // the Arabic names are short
  const { subjectLabel, total } = TRACK_LAYOUT[track];
  const column = ((PAGE.width - 2 * PAGE.padX) * (100 - subjectLabel - total)) / 100 / subjectCount;
  const em = [...label.toUpperCase()].reduce((w, c) => w + (CAP_WIDTH[c.charCodeAt(0) - 65] ?? 0.65), 0);
  return Math.min(normal, Math.floor(((column - 4) / em) * 10) / 10); // 4pt keeps neighbours apart
}

/** Logo shapes in a 100 x 86 box: two leaves with the darker overlap between them. */
export const LOGO = {
  viewBox: "0 0 100 86",
  width: 57,
  height: 49,
  shapes: [
    { d: "M0 0 Q30 4 50 24 Q80 48 82 86 L0 86 Z", fill: "#3f8f63" },
    { d: "M100 0 Q70 4 50 24 Q20 48 18 86 L100 86 Z", fill: "#6f9a45" },
    { d: "M50 24 Q80 48 82 86 L18 86 Q20 48 50 24 Z", fill: "#3c7148" },
  ],
};
