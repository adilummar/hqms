// Presentation rules shared by every renderer of the progress card (HTML screen/print and PDF),
// so a card reads the same wherever it is produced. Pure module.
import type { CardTrackData } from "@/lib/exams/progress-card";
import { HIFZ_LEVEL_LABEL } from "@/lib/hifz/level-rules";

export const SECTION_TITLE: Record<CardTrackData["track"], string> = {
  hifz: "HIFZ EXAM RESULT",
  madrasa: "HIFZ MADRASA RESULT",
  school: "HIFZ SCHOOL RESULT",
};

/** Header label for a subject column, as printed on the paper card. */
export function columnLabel(track: CardTrackData["track"], name: string) {
  const n = name.trim().toLowerCase();
  if (track === "hifz") {
    if (/^hifz/.test(n)) return "HIFZ";
    if (/qira/.test(n)) return "QIRATH";
    if (/t(h)?a?j(w|v)ee?d/.test(n)) return "TAJWEED";
  }
  if (track === "madrasa") {
    if (/lisan|لسان/.test(n)) return "لسان";
    if (/fiqh|فقه/.test(n)) return "فقه";
    if (/th?ar[ie]*kh|تاريخ/.test(n)) return "تاريخ";
    if (/duroos|durus|دروس/.test(n)) return "دروس";
    if (/th?aj[wv](ee|i)d|تجويد/.test(n)) return "تجويد";
    if (/a[qk]u?(ee|i)da|عقيدة/.test(n)) return "عقيدة";
  }
  if (track === "school") {
    if (/^eng/.test(n)) return "ENG";
    if (/^mal/.test(n)) return "MLM";
    if (/^hin/.test(n)) return "HND";
    if (/^evs\W*soc/.test(n)) return "SOC"; // "EVS SOCIAL", beside "EVS SCIENCE"
    if (/^(sci|evs)/.test(n)) return "SCI";
    if (/^(math|mts)/.test(n)) return "MTS";
    if (/^(arab|arb)/.test(n)) return "ARB";
    if (/^(hist|his)/.test(n)) return "HIS";
    if (/^(geog|geo)/.test(n)) return "GEO";
    if (/^(bio)/.test(n)) return "BIO";
    if (/^(phys|phy)/.test(n)) return "PHY";
    if (/^(chem|che)/.test(n)) return "CHE";
    if (/^(soc|ss\b)/.test(n)) return "SS";
    if (/^(comp|it\b|ict)/.test(n)) return "IT";
    if (/^(urdu)/.test(n)) return "URD";
    if (/^(sansk)/.test(n)) return "SKT";
    // Any other long name: first 3 letters, so it always fits its column.
    if (n.length > 5) return name.trim().slice(0, 3).toUpperCase();
  }
  return name.toUpperCase();
}

// Left-to-right subject order on the paper card; anything else follows in the exam's own order.
const PAPER_ORDER: Record<CardTrackData["track"], string[]> = {
  hifz: ["HIFZ", "QIRATH", "TAJWEED"],
  madrasa: ["لسان", "فقه", "تاريخ", "دروس", "تجويد", "عقيدة"],
  school: ["ENG", "MLM", "HND", "SCI", "SOC", "MTS"],
};

/** Subjects with their printed header, in the paper card's order. */
export function subjectColumns(t: CardTrackData) {
  const order = PAPER_ORDER[t.track];
  const pos = (label: string) => (order.includes(label) ? order.indexOf(label) : order.length);
  return t.subjects
    .map((s) => ({ ...s, label: columnLabel(t.track, s.name) }))
    .sort((a, b) => pos(a.label) - pos(b.label)); // stable: unknown subjects keep their order
}

/** Madrasa standards print as Roman numerals ("8" → "VIII"); any other class name is left alone. */
export function standardLabel(t: CardTrackData): string {
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const name = (t.className ?? "").trim();
  if (t.track === "madrasa" && /^\d+$/.test(name)) return roman[Number(name) - 1] ?? name;
  return name.toUpperCase();
}

/** "2" → "2 Juz", "1.25" → "1.25 Juz"; anything non-numeric (a typed note) is left alone. */
export function juzDisplay(v: string | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  return /^\d+(\.\d+)?$/.test(v.trim()) ? `${v.trim()} Juz` : v;
}

/** The two label/value rows on the left of a track's header block. null value = unavailable. */
export function metaLeft(t: CardTrackData): [string, string | null][] {
  return t.track === "hifz"
    ? [
        // Paper card prints the bare number ("19"), no "Juz" suffix.
        ["Memorized Juz", t.memorizedJuz?.trim() || null],
        ["To be Obtained", t.toBeObtained?.trim() || null],
      ]
    : [
        ["Standard", standardLabel(t) || null],
        ["Class Teacher", t.teacher ? t.teacher.toUpperCase() : t.teacher],
      ];
}

/** "2 (Junior)" for Hifz (rank within the level across all Hifz classes), plain "2" otherwise. */
export function rankDisplay(t: CardTrackData): string {
  if (t.rank === null) return t.track === "hifz" && t.level ? `— (${HIFZ_LEVEL_LABEL[t.level]})` : "—";
  return t.track === "hifz" && t.level ? `${t.rank} (${HIFZ_LEVEL_LABEL[t.level]})` : String(t.rank);
}

export const metaRight = (t: CardTrackData): [string, string][] => [
  ["Rank", rankDisplay(t)],
  ["Status", t.status],
];

/** Safe file name stem: "211-Ahammed-Nuhman". */
export function cardFileStem(admissionNumber: string, studentName: string): string {
  const clean = (s: string) =>
    s.normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return [clean(admissionNumber), clean(studentName)].filter(Boolean).join("-") || "progress-card";
}

interface NamedClass { track: string; className: string; studentCount: number }

/** The class a name shortcut opens. Names can repeat (an old, empty "HA" beside the current one): most students wins. */
export function classForShortcut<C extends NamedClass>(options: C[], track: string, name: string): C | undefined {
  return options
    .filter((c) => c.track === track && c.className.trim() === name)
    .sort((a, b) => b.studentCount - a.studentCount)[0];
}

/** Class name for a list; same-named classes also show how many students they have. */
export function classOptionLabel(c: NamedClass, options: NamedClass[]): string {
  const same = options.filter((o) => o.track === c.track && o.className.trim() === c.className.trim());
  if (same.length < 2) return c.className;
  return `${c.className} (${c.studentCount === 0 ? "no students" : `${c.studentCount} student${c.studentCount === 1 ? "" : "s"}`})`;
}

/** Makes names unique inside one ZIP: a, a → a, a-2 */
export function uniqueName(name: string, used: Set<string>): string {
  let candidate = name;
  let i = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${name}-${i++}`;
  used.add(candidate.toLowerCase());
  return candidate;
}
