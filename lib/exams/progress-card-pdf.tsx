// Server-side PDF of the progress card. Vector (real text, A4, one card per page), built with
// @react-pdf/renderer from the SAME ProgressCardData and the same label rules
// (lib/exams/progress-card-view.ts) as the on-screen card, so content cannot drift.
// Layout copies the college's printed card: green title bars, green label text,
// black values, dark grid lines.
import path from "node:path";
import React from "react";
import { Document, Page, View, Text, Svg, Path, Font, renderToBuffer } from "@react-pdf/renderer";
import type { CardTrackData, ProgressCardData } from "@/lib/exams/progress-card";
import { arabicOutline, isPureArabic, type ShapingFont } from "@/lib/exams/arabic-glyphs";
import { SECTION_TITLE, columnLabel, metaLeft, metaRight } from "@/lib/exams/progress-card-view";

const GREEN = "#2f7d46";
const LINE = "#3a3a3a";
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
const T = ({ children, style }: { children: React.ReactNode; style?: object }) => {
  const text = typeof children === "string" ? children : "";
  const arabic = ARABIC.test(text);
  // Arabic uses the bold Naskh face (the regular face prints thin/faint on the green bars).
  return (
    <Text
      style={
        arabic
          ? { fontSize: 11, ...style, fontFamily: "NotoNaskh", fontWeight: 700 }
          : { fontFamily: "Helvetica-Bold", fontSize: 11, ...style }
      }
    >
      {children}
    </Text>
  );
};

const border = { borderWidth: 0.8, borderColor: LINE, borderStyle: "solid" as const };
const cellBase = { ...border, paddingVertical: 4, paddingHorizontal: 6, justifyContent: "center" as const };
const labelText = { color: GREEN };

function Logo() {
  return (
    <Svg viewBox="0 0 100 100" width={62} height={62}>
      <Path d="M5 25 Q30 25 50 45 L50 95 L5 95 Z" fill="#4ade80" />
      <Path d="M95 25 Q70 25 50 45 L50 95 L95 95 Z" fill="#86efac" />
      <Path d="M25 95 Q50 35 75 95 Z" fill="#166534" />
    </Svg>
  );
}

function Track({ t }: { t: CardTrackData }) {
  const left = metaLeft(t);
  const right = metaRight(t);
  const subjectCount = t.subjects.length;
  // Many subjects (e.g. 10 school subjects) → tighter cells and smaller text so headers never overlap.
  const dense = subjectCount > 6;
  const subjCell = { ...cellBase, flex: 1, alignItems: "center" as const, ...(dense ? { paddingHorizontal: 1.5 } : {}) };
  const headSize = dense ? 8.5 : 11.5;
  const valueSize = dense ? 9.5 : 11;
  const LABEL_W = "25%";
  const TOTAL_W = "14%";
  return (
    <View wrap={false} style={{ marginBottom: 20 }}>
      {/* Section title bar */}
      <View style={{ ...cellBase, backgroundColor: GREEN, alignItems: "center", paddingVertical: 3 }}>
        <T style={{ color: "#ffffff", fontSize: 13 }}>{SECTION_TITLE[t.track]}</T>
      </View>

      {/* Meta rows: label (green) | value | Rank/Status (green) | value */}
      {[0, 1].map((i) => (
        <View key={i} style={{ flexDirection: "row" }}>
          <View style={{ ...cellBase, width: LABEL_W }}><T style={labelText}>{left[i][0]}</T></View>
          <View style={{ ...cellBase, width: "35%" }}><T>{left[i][1] ?? "—"}</T></View>
          <View style={{ ...cellBase, width: "20%" }}><T style={labelText}>{right[i][0]}</T></View>
          <View style={{ ...cellBase, width: "20%" }}><T>{right[i][1]}</T></View>
        </View>
      ))}

      {subjectCount > 0 ? (
        <View>
          {/* Subject header row (green, white text) */}
          <View style={{ flexDirection: "row", backgroundColor: GREEN }}>
            <View style={{ ...cellBase, width: LABEL_W }} />
            {t.subjects.map((s, i) => {
              const label = columnLabel(t.track, s.name);
              // Arabic headers print larger so they read as clearly as the English ones.
              const size = ARABIC.test(label) ? headSize + 2 : headSize;
              return (
                <View key={i} style={{ ...subjCell, paddingVertical: 3 }}>
                  {isPureArabic(label) ? (
                    <ArabicText text={label} size={size} color="#ffffff" />
                  ) : (
                    <T style={{ color: "#ffffff", fontSize: size, textAlign: "center" }}>{label}</T>
                  )}
                </View>
              );
            })}
            <View style={{ ...cellBase, width: TOTAL_W, alignItems: "center", paddingVertical: 3 }}>
              <T style={{ color: "#ffffff", fontSize: headSize }}>TOTAL</T>
            </View>
          </View>
          {[
            ["Max. Mark", t.subjects.map((s) => String(s.maxMark)), String(t.totalMax)],
            ["Scored", t.subjects.map((s) => String(s.scored)), String(t.totalScored)],
          ].map(([label, cells, total], r) => (
            <View key={r} style={{ flexDirection: "row" }}>
              <View style={{ ...cellBase, width: LABEL_W }}><T style={labelText}>{label as string}</T></View>
              {(cells as string[]).map((c, i) => (
                <View key={i} style={subjCell}><T style={{ fontSize: valueSize }}>{c}</T></View>
              ))}
              <View style={{ ...cellBase, width: TOTAL_W, alignItems: "center" }}><T>{total as string}</T></View>
            </View>
          ))}
        </View>
      ) : (
        <View style={cellBase}>
          <T style={{ fontFamily: "Helvetica-Oblique", color: "#6b7280" }}>Marks not entered for this exam.</T>
        </View>
      )}

      {t.track === "hifz" && t.remarks ? (
        <View style={{ flexDirection: "row" }}>
          <View style={{ ...cellBase, width: LABEL_W }}><T style={labelText}>Remarks</T></View>
          <View style={{ ...cellBase, flex: 1 }}><T style={{ fontFamily: "Helvetica" }}>{t.remarks}</T></View>
        </View>
      ) : null}
    </View>
  );
}

function CardPage({ data }: { data: ProgressCardData }) {
  return (
    <Page size="A4" style={{ paddingVertical: 28, paddingHorizontal: 40, fontFamily: "Helvetica-Bold", color: "#000000" }}>
      {/* Header: logo left, Arabic + English college name right */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        <Logo />
        <View style={{ alignItems: "flex-start", paddingLeft: 8 }}>
          <ArabicText text="كلية تحفيظ القرآن لمجمع مليبار الإسلامي" size={16} color="#c9a227" style={{ alignSelf: "flex-end" }} />
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 19, color: GREEN, marginTop: 1 }}>
            MIC THAHFEEZUL QUR&apos;AN COLLEGE
          </Text>
          <Text style={{ fontFamily: "Helvetica-Oblique", fontSize: 8.5, color: "#000000", marginTop: 2 }}>
            Udma West, Udma P.O, Kasaragod Dt., Kerala, India, 671319
          </Text>
        </View>
      </View>

      {/* Title pill */}
      <View style={{ alignItems: "center", marginTop: 10 }}>
        <View style={{ backgroundColor: GREEN, borderRadius: 7, borderWidth: 1.5, borderColor: "#a7d7b4", paddingVertical: 4, paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 15, color: "#ffffff" }}>PROGRESS REPORT {data.periodLabel}</Text>
        </View>
      </View>

      {/* Student block */}
      <View style={{ marginTop: 16, marginBottom: 6, paddingHorizontal: 4 }}>
        {[
          [["Ad. No :", data.admissionNumber], ["Name :", data.studentName.toUpperCase()]],
          [["Class :", data.header.className.toUpperCase()], ["Mentor :", data.header.mentor.toUpperCase()]],
        ].map((row, i) => (
          <View key={i} style={{ flexDirection: "row", marginBottom: 8 }}>
            {row.map(([k, v], j) => (
              <View key={j} style={{ flexDirection: "row", width: j === 0 ? "45%" : "55%" }}>
                <Text style={{ width: j === 0 ? 60 : 62, fontSize: 11.5, color: "#444444" }}>{k}</Text>
                <Text style={{ fontSize: 11.5, flex: 1 }}>{v}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      <View style={{ marginTop: 6 }}>
        {data.tracks.length === 0 ? (
          <View style={{ ...cellBase, borderStyle: "dashed", paddingVertical: 24, alignItems: "center" }}>
            <T style={{ fontFamily: "Helvetica", color: "#6b7280" }}>No exam marks found for this student in this examination.</T>
          </View>
        ) : (
          data.tracks.map((t) => <Track key={t.track} t={t} />)
        )}
      </View>

      {/* Footer: Remarks, then signature labels */}
      <View style={{ marginTop: 18, paddingHorizontal: 6 }}>
        <Text style={{ fontSize: 10 }}>Remarks</Text>
        <View style={{ flexDirection: "row", marginTop: 26 }}>
          {["Class teacher", "Guardian", "Principal"].map((l) => (
            <Text key={l} style={{ flex: 1, textAlign: "center", fontSize: 10 }}>{l}</Text>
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
