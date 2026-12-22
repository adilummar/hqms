// Arabic text as one vector outline, positioned by the font's own shaping.
//
// Why not a plain <Text>: @react-pdf/textkit overwrites every glyph's yOffset after shaping
// (resolveRunYOffset). Noto Naskh stores letters and their dots as separate glyphs and places the
// dots with those offsets, so in a <Text> the dots float away from their letters.

interface GlyphPath {
  transform(m0: number, m1: number, m2: number, m3: number, m4: number, m5: number): GlyphPath;
  toSVG(): string;
}

/** The part of a fontkit font used here. */
export interface ShapingFont {
  ascent: number;
  descent: number;
  unitsPerEm: number;
  layout(text: string): {
    glyphs: { path: GlyphPath }[];
    positions: { xAdvance: number; xOffset: number; yOffset: number }[];
  };
}

/** Only Arabic letters/marks and spaces: no digits or Latin, which would need bidi reordering. */
export const isPureArabic = (text: string) =>
  /[\u0621-\u064A]/.test(text) && /^[\u0621-\u065F\u0670-\u06D3\s]+$/.test(text);

/** SVG path data (font units, y down, baseline at `ascent`) plus the size of its box. */
export function arabicOutline(font: ShapingFont, text: string) {
  const { glyphs, positions } = font.layout(text);
  let x = 0;
  let d = "";
  glyphs.forEach((g, i) => {
    const p = positions[i];
    d += g.path.transform(1, 0, 0, -1, x + p.xOffset, font.ascent - p.yOffset).toSVG();
    x += p.xAdvance;
  });
  return { d, width: x, height: font.ascent - font.descent, unitsPerEm: font.unitsPerEm };
}
