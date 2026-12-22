import { test } from "node:test";
import assert from "node:assert/strict";
import { columnLabel } from "./progress-card-view";
import { arabicOutline, isPureArabic, type ShapingFont } from "./arabic-glyphs";

test("Madrasa Thareekh prints in Arabic however it is spelled", () => {
  for (const n of ["THAREEKH", "Thareekh", "Tareekh", "Tarikh", "تاريخ"]) assert.equal(columnLabel("madrasa", n), "تاريخ");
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
