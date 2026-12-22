import { test } from "node:test";
import assert from "node:assert/strict";
import type { CardTrackData } from "./progress-card";
import { classForShortcut, classOptionLabel, columnLabel, standardLabel, subjectColumns } from "./progress-card-view";
import { subjectHeadSize } from "./progress-card-layout";
import { arabicOutline, isPureArabic, type ShapingFont } from "./arabic-glyphs";

test("Madrasa Thareekh prints in Arabic however it is spelled", () => {
  for (const n of ["THAREEKH", "Thareekh", "Tareekh", "Tarikh", "تاريخ"]) assert.equal(columnLabel("madrasa", n), "تاريخ");
});

test("Madrasa Thajweed and Aqeeda print in Arabic; Hifz Tajweed stays in English", () => {
  for (const n of ["THAJWEED", "Tajweed", "Thajwid", "تجويد"]) assert.equal(columnLabel("madrasa", n), "تجويد");
  for (const n of ["AQEEDA", "Aqeedah", "Aqida", "عقيدة"]) assert.equal(columnLabel("madrasa", n), "عقيدة");
  assert.equal(columnLabel("hifz", "THAJWEED"), "TAJWEED");
});

test("isPureArabic: only text that needs no bidi reordering", () => {
  assert.ok(isPureArabic("فقه"));
  assert.ok(isPureArabic("كلية تحفيظ القرآن"));
  for (const t of ["FIQH", "فقه 2", "فقه (A)", "", " "]) assert.equal(isPureArabic(t), false);
});

test("arabicOutline keeps the font's vertical dot offsets", () => {
  const calls: number[][] = [];
  const path = { transform: (...m: number[]) => (calls.push(m), path), toSVG: () => "M0 0Z" };
  const font: ShapingFont = {
    ascent: 1000, descent: -500, unitsPerEm: 1000,
    layout: () => ({
      glyphs: [{ path }, { path }],
      positions: [{ xAdvance: 0, xOffset: 92, yOffset: -276 }, { xAdvance: 400, xOffset: 0, yOffset: 0 }],
    }),
  };
  const o = arabicOutline(font, "ف");
  assert.deepEqual(calls, [[1, 0, 0, -1, 92, 1276], [1, 0, 0, -1, 0, 1000]]);
  assert.equal(o.width, 400);
  assert.equal(o.height, 1500);
});

const track = (t: "hifz" | "madrasa" | "school", className: string, names: string[]) =>
  ({ track: t, className, teacher: "T", rank: 1, status: "PASS", subjects: names.map((name, i) => ({ name, maxMark: 100, scored: i })), totalMax: 0, totalScored: 0 }) as CardTrackData;

test("subjects print in the paper card's order and keep their own marks; others follow", () => {
  assert.deepEqual(
    subjectColumns(track("madrasa", "8", ["Lisan", "Fiqh", "Duroos", "Thareekh"])).map((s) => [s.label, s.scored]),
    [["لسان", 0], ["فقه", 1], ["تاريخ", 3], ["دروس", 2]]
  );
  assert.deepEqual(
    subjectColumns(track("school", "HS4", ["MLM", "English", "Physics", "Hindi", "Biology"])).map((s) => s.label),
    ["ENG", "MLM", "HND", "PHY", "BIO"]
  );
});

test("EVS Science and EVS Social get different headers, before Maths", () => {
  assert.deepEqual(
    subjectColumns(track("school", "HS1", ["ENG", "MLM", "HND", "MTS", "EVS SOCIAL", "EVS SCIENCE"])).map((s) => [s.label, s.scored]),
    [["ENG", 0], ["MLM", 1], ["HND", 2], ["SCI", 5], ["SOC", 4], ["MTS", 3]]
  );
  assert.equal(columnLabel("school", "EVS"), "SCI");
});

test("a subject name too wide for its column gets smaller type; the rest keep the normal size", () => {
  // Five Madrasa subjects: 53.7pt per column; THAJWEED is 6.0em wide, AQEEDA 4.5em.
  for (const [name, em] of [["THAJWEED", 6.0], ["AQEEDA", 4.49]] as const) {
    const size = subjectHeadSize("madrasa", name, 5);
    assert.ok(size * em < 51 && size >= 8, `${name} ${size}`);
  }
  assert.equal(subjectHeadSize("madrasa", "فقه", 5), 14);
  assert.equal(subjectHeadSize("hifz", "TAJWEED", 3), 14);
  for (const s of ["ENG", "MLM", "HND", "SCI", "SOC", "MTS"]) assert.equal(subjectHeadSize("school", s, 6), 14);
  for (const s of ["MLM", "HND", "CHE"]) assert.equal(subjectHeadSize("school", s, 10), 10);
});

test("only numeric Madrasa standards become Roman numerals", () => {
  assert.equal(standardLabel(track("madrasa", "8", [])), "VIII");
  assert.equal(standardLabel(track("madrasa", "8 A", [])), "8 A");
  assert.equal(standardLabel(track("madrasa", "15", [])), "15");
  assert.equal(standardLabel(track("school", "8", [])), "8");
  assert.equal(standardLabel(track("school", "hs2", [])), "HS2");
});

test("two classes named HA: the shortcut opens the one with students and the list tells them apart", () => {
  const c = (id: string, className: string, studentCount: number, track = "hifz") => ({ id, track, className, studentCount });
  const options = [c("old", "HA", 0), c("now", "HA", 13), c("hb", "HB", 12), c("m", "HA", 40, "madrasa")];
  assert.equal(classForShortcut(options, "hifz", "HA")?.id, "now");
  assert.equal(classForShortcut(options, "hifz", "HC"), undefined);
  assert.deepEqual(options.map((o) => classOptionLabel(o, options)), ["HA (no students)", "HA (13 students)", "HB", "HA"]);
});
