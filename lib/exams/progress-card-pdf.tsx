// Server-side PDF of the progress card. Vector (real text, A4, one card per page), built with
// @react-pdf/renderer from the SAME ProgressCardData and the same label rules
// (lib/exams/progress-card-view.ts) as the on-screen card, so content cannot drift.
// Layout copies the college's printed card; the measurements are in progress-card-layout.ts.
import path from "node:path";
import React from "react";
import { Document, Page, View, Text, Svg, Path, Font, renderToBuffer } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import type { CardTrackData, ProgressCardData } from "@/lib/exams/progress-card";
import { arabicOutline, isPureArabic, type ShapingFont } from "@/lib/exams/arabic-glyphs";
import { COLLEGE_NAME_AR_BOX as AR, COLLEGE_NAME_AR_PATH } from "@/lib/exams/college-name-ar";
import { COLOR, DENSE_ABOVE, LOGO, PAGE, SIZE, TRACK_LAYOUT, subjectHeadSize } from "@/lib/exams/progress-card-layout";
import { SECTION_TITLE, metaLeft, metaRight, subjectColumns } from "@/lib/exams/progress-card-view";

const fontDir = path.join(process.cwd(), "lib", "fonts");

let fontsReady = false;
function ensureFonts() {
  if (fontsReady) return;
  Font.register({
    family: "NotoNaskh",
    fonts: [
      { src: path.join(fontDir, "NotoNaskhArabic-Regular.ttf"), fontWeight: 400 },
      { src: path.join(fontDir, "NotoNaskhArabic-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Montserrat",
    fonts: [
      { src: path.join(fontDir, "Montserrat-SemiBold.ttf"), fontWeight: 600 },
      { src: path.join(fontDir, "Montserrat-SemiBoldItalic.ttf"), fontWeight: 600, fontStyle: "italic" },
      { src: path.join(fontDir, "Montserrat-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({ family: "Anek", src: path.join(fontDir, "AnekMalayalam-SemiBold.ttf"), fontWeight: 600 });
  Font.register({ family: "RobotoCondensed", src: path.join(fontDir, "Roboto_Condensed-Bold.ttf"), fontWeight: 700 });
  Font.registerHyphenationCallback((w: string) => [w]); // never split words
  fontsReady = true;
}

const ARABIC_FACE = { fontFamily: "NotoNaskh", fontWeight: 700, fontStyle: "normal" as const };

/** Pure-Arabic text drawn as an outline so its dots sit where the font puts them (see arabic-glyphs.ts). */
function ArabicText({ text, size, color, style }: { text: string; size: number; color: string; style?: object }) {
  // Loaded by renderProgressCardPdf before rendering starts.
  const font = Font.getFont(ARABIC_FACE)?.data as unknown as ShapingFont;
  const o = arabicOutline(font, text);
  const k = size / o.unitsPerEm;
  return (
    <Svg viewBox={`0 0 ${o.width} ${o.height}`} style={{ width: o.width * k, height: o.height * k, maxWidth: "100%", ...style }}>
      <Path d={o.d} fill={color} />
    </Svg>
  );
}

const ARABIC = /[؀-ۿ]/;
const HEADING = { fontFamily: "Montserrat", fontWeight: 600 as const };
const LABEL = { fontFamily: "Montserrat", fontWeight: 700 as const, fontSize: SIZE.label, color: COLOR.label };
const VALUE = { fontFamily: "Anek", fontWeight: 600 as const, fontSize: SIZE.value, color: COLOR.text };

/** Text in the given style; Arabic (e.g. in a remark) falls back to the Naskh face. */
const T = ({ children, style }: { children: string; style: Style }) => (
  <Text style={ARABIC.test(children) ? { ...style, fontFamily: "NotoNaskh", fontWeight: 700 } : style}>{children}</Text>
);

const RULE = `0.8pt solid ${COLOR.line}`;

/** A row of bordered cells. The table draws its left edge, each cell its right and bottom edge. */
function Row({ widths, cells }: { widths: (number | null)[]; cells: { text: string; style: Style; indent?: number }[] }) {
  return (
    <View style={{ flexDirection: "row", minHeight: SIZE.row, borderBottom: RULE }}>
      {cells.map((c, i) => (
        <View
          key={i}
          style={{
            ...(widths[i] === null ? { flexGrow: 1, flexShrink: 1, flexBasis: 0 } : { width: `${widths[i]}%` }),
            borderRight: i < cells.length - 1 ? RULE : undefined,
            justifyContent: "center",
            paddingVertical: 2,
            ...(c.indent === undefined ? { alignItems: "center" as const } : { paddingLeft: c.indent, paddingRight: 4 }),
          }}
        >
          <T style={c.style}>{c.text}</T>
        </View>
      ))}
    </View>
  );
}

function Track({ t }: { t: CardTrackData }) {
  const left = metaLeft(t);
  const right = metaRight(t);
  const L = TRACK_LAYOUT[t.track];
  const subjects = subjectColumns(t);
  const dense = subjects.length > DENSE_ABOVE;
  const headSize = dense ? SIZE.headDense : SIZE.head;
  const mark = { ...VALUE, fontSize: dense ? SIZE.valueDense : SIZE.value };
  const widths = [L.subjectLabel, ...subjects.map(() => null), L.total];
  return (
    <View wrap={false} style={{ marginBottom: SIZE.trackGap, borderLeft: RULE, borderRight: RULE, borderTop: RULE }}>
      <View style={{ backgroundColor: COLOR.green, height: SIZE.titleBar, alignItems: "center", justifyContent: "center", borderBottom: RULE }}>
        <Text style={{ ...HEADING, color: "#ffffff", fontSize: SIZE.title }}>{SECTION_TITLE[t.track]}</Text>
      </View>

      {[0, 1].map((i) => (
        <Row
          key={i}
          widths={L.meta}
          cells={[
            { text: left[i][0], style: LABEL, indent: 9 },
            { text: left[i][1] ?? "—", style: VALUE, indent: L.valueIndent },
            { text: right[i][0], style: LABEL, indent: 14 },
            { text: right[i][1], style: VALUE, indent: L.centreRight ? undefined : 16 },
          ]}
        />
      ))}

      {subjects.length > 0 ? (
        <View>
          {/* One unbroken green bar, no lines between the headers */}
          <View style={{ flexDirection: "row", backgroundColor: COLOR.green, height: SIZE.headBar, alignItems: "center", borderBottom: RULE }}>
            <View style={{ width: `${L.subjectLabel}%` }} />
            {subjects.map((s, i) => (
              <View key={i} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: "center" }}>
                {isPureArabic(s.label) ? (
                  <ArabicText text={s.label} size={headSize} color="#ffffff" />
                ) : (
                  <T style={{ ...HEADING, color: "#ffffff", fontSize: subjectHeadSize(t.track, s.label, subjects.length) }}>{s.label}</T>
                )}
              </View>
            ))}
            <View style={{ width: `${L.total}%`, alignItems: "center" }}>
              <Text style={{ ...HEADING, color: "#ffffff", fontSize: dense ? 12 : headSize }}>TOTAL</Text>
            </View>
          </View>
          <Row
            widths={widths}
            cells={[
              { text: "Max. Mark", style: LABEL, indent: 9 },
              ...subjects.map((s) => ({ text: String(s.maxMark), style: mark })),
              { text: String(t.totalMax), style: VALUE },
            ]}
          />
          <Row
            widths={widths}
            cells={[
              { text: "Scored", style: LABEL, indent: 9 },
              ...subjects.map((s) => ({ text: String(s.scored), style: mark })),
              { text: String(t.totalScored), style: VALUE },
            ]}
          />
        </View>
      ) : (
        <Row widths={[100]} cells={[{ text: "Marks not entered for this exam.", style: { ...VALUE, color: "#6b7280" }, indent: 9 }]} />
      )}
    </View>
  );
}

function CardPage({ data }: { data: ProgressCardData }) {
  const remarks = data.tracks.find((t) => t.track === "hifz")?.remarks;
  const student = { ...VALUE, fontSize: 14 };
  const footer = { ...VALUE, fontSize: 11, color: COLOR.studentLabel };
  return (
    <Page size="A4" style={{ paddingTop: PAGE.padTop, paddingBottom: PAGE.padBottom, paddingHorizontal: PAGE.padX }}>
      {/* Header: logo, then the Arabic name, English name and address at one common width */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        <Svg viewBox={LOGO.viewBox} style={{ width: LOGO.width, height: LOGO.height }}>
          {LOGO.shapes.map((s) => <Path key={s.d} d={s.d} fill={s.fill} />)}
        </Svg>
        <View style={{ marginLeft: 15, width: 264 }}>
          <Svg viewBox={`${AR.x} ${AR.y} ${AR.width} ${AR.height}`} style={{ width: 262, height: (262 * AR.height) / AR.width }}>
            <Path d={COLLEGE_NAME_AR_PATH} fill={COLOR.gold} />
          </Svg>
          <Text style={{ fontFamily: "RobotoCondensed", fontWeight: 700, fontSize: 18.1, lineHeight: 1.1, color: COLOR.green }}>
            MIC THAHFEEZUL QUR&apos;AN COLLEGE
          </Text>
          <Text style={{ ...HEADING, fontStyle: "italic", fontSize: 8.4, lineHeight: 1.1, color: COLOR.text }}>
            Udma West, Udma P.O, Kasaragod Dt., Kerala, India, 671319
          </Text>
        </View>
      </View>

      <View style={{ alignItems: "center", marginTop: 9 }}>
        <View style={{ backgroundColor: COLOR.green, borderRadius: 6, height: 29, justifyContent: "center", paddingHorizontal: 7 }}>
          <Text style={{ ...HEADING, fontSize: 17.5, color: "#ffffff" }}>PROGRESS REPORT {data.periodLabel}</Text>
        </View>
      </View>

      {/* Student block: colons line up */}
      <View style={{ marginTop: 17, marginBottom: 12, paddingLeft: 9 }}>
        {[
          [["Ad. No", data.admissionNumber], ["Name", data.studentName.toUpperCase()]],
          [["Class", data.header.className.toUpperCase()], ["Mentor", data.header.mentor.toUpperCase()]],
        ].map((row, i) => (
          <View key={i} style={{ flexDirection: "row", minHeight: 26, alignItems: "center" }}>
            {row.map(([k, v], j) => (
              <View key={j} style={{ flexDirection: "row", width: j === 0 ? "44%" : "56%" }}>
                <Text style={{ ...student, color: COLOR.studentLabel, width: 49 }}>{k}</Text>
                <Text style={{ ...student, color: COLOR.studentLabel, width: 16 }}>:</Text>
                <View style={{ flex: 1 }}><T style={student}>{v}</T></View>
              </View>
            ))}
          </View>
        ))}
      </View>

      {data.tracks.length === 0 ? (
        <View style={{ border: `0.8pt dashed ${COLOR.line}`, paddingVertical: 24, alignItems: "center" }}>
          <Text style={{ ...VALUE, color: "#6b7280" }}>No exam marks found for this student in this examination.</Text>
        </View>
      ) : (
        data.tracks.map((t) => <Track key={t.track} t={t} />)
      )}

      {/* Footer: Remarks, then the signature labels */}
      <View wrap={false} style={{ marginTop: 14, paddingLeft: 16 }}>
        <View style={{ flexDirection: "row" }}>
          <Text style={footer}>Remarks</Text>
          {remarks ? <View style={{ flex: 1, paddingLeft: 12 }}><T style={{ ...footer, color: COLOR.text }}>{remarks}</T></View> : null}
        </View>
        <View style={{ flexDirection: "row", marginTop: 20 }}>
          {["Class teacher", "Guardian", "Principal"].map((l) => (
            <Text key={l} style={{ ...footer, flex: 1, textAlign: "center" }}>{l}</Text>
          ))}
        </View>
      </View>
    </Page>
  );
}

/** One PDF buffer containing one page per card (a single card = a one-page PDF). */
export async function renderProgressCardPdf(cards: ProgressCardData[]): Promise<Buffer> {
  ensureFonts();
  await Font.load(ARABIC_FACE);
  const doc = (
    <Document title={cards.length === 1 ? `Progress Report - ${cards[0].studentName}` : "Progress Reports"} author="MIC Thahfeezul Qur'an College">
      {cards.map((c, i) => <CardPage key={i} data={c} />)}
    </Document>
  );
  return renderToBuffer(doc);
}
