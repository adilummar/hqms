import localFont from "next/font/local";
import type { CardTrackData, ProgressCardData } from "@/lib/exams/progress-card";
import { isPureArabic } from "@/lib/exams/arabic-glyphs";
import { COLLEGE_NAME_AR, COLLEGE_NAME_AR_BOX as AR, COLLEGE_NAME_AR_PATH } from "@/lib/exams/college-name-ar";
import { COLOR, DENSE_ABOVE, LOGO, PAGE, SIZE, TRACK_LAYOUT, subjectHeadSize } from "@/lib/exams/progress-card-layout";
import { SECTION_TITLE, metaLeft as metaLeftRows, metaRight as metaRightRows, subjectColumns } from "@/lib/exams/progress-card-view";

// Printed progress report, laid out like the college's paper card:
// header → student block → HIFZ / MADRASA / SCHOOL result tables → remarks + signatures.
// Measurements are shared with the PDF (progress-card-layout.ts), so both look the same.
// Pure presentational (no hooks) so it renders on the server.

const montserrat = localFont({
  src: [
    { path: "../../lib/fonts/Montserrat-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../../lib/fonts/Montserrat-SemiBoldItalic.ttf", weight: "600", style: "italic" },
    { path: "../../lib/fonts/Montserrat-Bold.ttf", weight: "700", style: "normal" },
  ],
  preload: false,
});
const anek = localFont({ src: "../../lib/fonts/AnekMalayalam-SemiBold.ttf", weight: "600", preload: false });
const robotoCondensed = localFont({ src: "../../lib/fonts/Roboto_Condensed-Bold.ttf", weight: "700", preload: false });
const naskh = localFont({ src: "../../lib/fonts/NotoNaskhArabic-Bold.ttf", weight: "700", preload: false });

const pt = (n: number) => `${n}pt`;
const RULE = `0.8pt solid ${COLOR.line}`;
const HEADING = { fontFamily: montserrat.style.fontFamily, fontWeight: 600 } as const;
const LABEL = { fontFamily: montserrat.style.fontFamily, fontWeight: 700, fontSize: pt(SIZE.label), color: COLOR.label } as const;
const VALUE = { fontFamily: anek.style.fontFamily, fontWeight: 600, fontSize: pt(SIZE.value), color: COLOR.text } as const;

const ARABIC = { fontFamily: naskh.style.fontFamily, fontWeight: 700 } as const;

const TABLE = { width: "100%", borderCollapse: "collapse", tableLayout: "fixed", lineHeight: 1.2 } as const;
const CELL = { border: RULE, height: pt(SIZE.row), padding: "1pt 4pt", verticalAlign: "middle" } as const;
const labelCell = (indent: number) => ({ ...CELL, ...LABEL, paddingLeft: pt(indent), textAlign: "left" }) as const;

function TrackSection({ t }: { t: CardTrackData }) {
  const metaLeft = metaLeftRows(t);
  const metaRight = metaRightRows(t);
  const L = TRACK_LAYOUT[t.track];
  const subjects = subjectColumns(t);
  const dense = subjects.length > DENSE_ABOVE;
  const headSize = dense ? SIZE.headDense : SIZE.head;
  const markCell = { ...CELL, ...VALUE, fontSize: pt(dense ? SIZE.valueDense : SIZE.value), textAlign: "center", padding: "1pt 0" } as const;
  const totalCell = { ...CELL, ...VALUE, textAlign: "center", padding: "1pt 0" } as const;
  const headCell = {
    ...HEADING, height: pt(SIZE.headBar), padding: 0, color: "#fff", textAlign: "center",
    // Side borders in the bar's own green hide the seams between cells
    background: COLOR.green, borderLeft: `0.8pt solid ${COLOR.green}`, borderRight: `0.8pt solid ${COLOR.green}`,
  } as const;

  return (
    <section className="break-inside-avoid" style={{ marginBottom: pt(SIZE.trackGap) }}>
      <table style={TABLE}>
        <colgroup>{L.meta.map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
        <thead>
          <tr>
            <th
              colSpan={4}
              style={{ ...HEADING, height: pt(SIZE.titleBar), padding: 0, border: RULE, background: COLOR.green, color: "#fff", fontSize: pt(SIZE.title), textAlign: "center" }}
            >
              {SECTION_TITLE[t.track]}
            </th>
          </tr>
        </thead>
        <tbody>
          {[0, 1].map((i) => (
            <tr key={i}>
              <td style={labelCell(9)}>{metaLeft[i][0]}</td>
              {/* null = not available: shown as a dash, never as 0 */}
              <td style={{ ...CELL, ...VALUE, paddingLeft: pt(L.valueIndent) }}>{metaLeft[i][1] ?? "—"}</td>
              <td style={labelCell(14)}>{metaRight[i][0]}</td>
              <td style={{ ...CELL, ...VALUE, ...(L.centreRight ? { textAlign: "center" as const } : { paddingLeft: pt(16) }) }}>{metaRight[i][1]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {subjects.length > 0 ? (
        <table style={{ ...TABLE, marginTop: "-0.8pt" }}>
          <colgroup>
            <col style={{ width: `${L.subjectLabel}%` }} />
            {subjects.map((_, i) => <col key={i} />)}
            <col style={{ width: `${L.total}%` }} />
          </colgroup>
          <thead>
            {/* One unbroken green bar, no lines between the headers */}
            <tr style={{ background: COLOR.green, border: RULE }}>
              <th style={headCell} />
              {subjects.map((s, i) => (
                <th key={i} style={{ ...headCell, fontSize: pt(subjectHeadSize(t.track, s.label, subjects.length)), ...(isPureArabic(s.label) ? ARABIC : {}) }}>{s.label}</th>
              ))}
              <th style={{ ...headCell, fontSize: pt(dense ? 12 : headSize) }}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={labelCell(9)}>Max. Mark</td>
              {subjects.map((s, i) => <td key={i} style={markCell}>{s.maxMark}</td>)}
              <td style={totalCell}>{t.totalMax}</td>
            </tr>
            <tr>
              <td style={labelCell(9)}>Scored</td>
              {subjects.map((s, i) => <td key={i} style={markCell}>{s.scored}</td>)}
              <td style={totalCell}>{t.totalScored}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <p style={{ ...VALUE, border: RULE, borderTop: 0, padding: "3pt 9pt", color: "#6b7280" }}>Marks not entered for this exam.</p>
      )}
    </section>
  );
}

function StudentField({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", minHeight: pt(26) }}>
      <span style={{ width: pt(49), flexShrink: 0, color: COLOR.studentLabel }}>{label}</span>
      <span style={{ width: pt(16), flexShrink: 0, color: COLOR.studentLabel }}>:</span>
      <span>{value.toUpperCase()}</span>
    </div>
  );
}

export function ProgressReportCard({ data }: { data: ProgressCardData }) {
  const remarks = data.tracks.find((t) => t.track === "hifz")?.remarks;
  return (
    <div className="overflow-x-auto">
      <div
        id="progress-card"
        className="mx-auto border border-gray-200 bg-white shadow-sm print:border-0 print:shadow-none"
        style={{
          boxSizing: "border-box",
          width: pt(PAGE.width),
          minHeight: pt(PAGE.minHeight),
          padding: `${pt(PAGE.padTop)} ${pt(PAGE.padX)} ${pt(PAGE.padBottom)}`,
          color: COLOR.text,
        }}
      >
        {/* Header: logo, then the Arabic name, English name and address at one common width */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg viewBox={LOGO.viewBox} style={{ width: pt(LOGO.width), height: pt(LOGO.height), flexShrink: 0 }} aria-hidden>
            {LOGO.shapes.map((s) => <path key={s.d} d={s.d} fill={s.fill} />)}
          </svg>
          <div style={{ marginLeft: pt(15), width: pt(264), whiteSpace: "nowrap", lineHeight: 1.1 }}>
            <svg
              role="img"
              aria-label={COLLEGE_NAME_AR}
              viewBox={`${AR.x} ${AR.y} ${AR.width} ${AR.height}`}
              style={{ display: "block", width: pt(262), height: pt((262 * AR.height) / AR.width) }}
            >
              <path d={COLLEGE_NAME_AR_PATH} fill={COLOR.gold} />
            </svg>
            <h1 style={{ fontFamily: robotoCondensed.style.fontFamily, fontWeight: 700, fontSize: pt(18.1), letterSpacing: 0, color: COLOR.green }}>
              MIC THAHFEEZUL QUR&apos;AN COLLEGE
            </h1>
            <p style={{ ...HEADING, fontStyle: "italic", fontSize: pt(8.4) }}>
              Udma West, Udma P.O, Kasaragod Dt., Kerala, India, 671319
            </p>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: pt(9) }}>
          <div
            style={{
              ...HEADING, display: "flex", alignItems: "center", height: pt(29), padding: "0 7pt", borderRadius: pt(6),
              background: COLOR.green, color: "#fff", fontSize: pt(17.5), whiteSpace: "nowrap",
            }}
          >
            PROGRESS REPORT {data.periodLabel}
          </div>
        </div>

        <div style={{ ...VALUE, fontSize: pt(14), lineHeight: 1.2, display: "grid", gridTemplateColumns: "44% 56%", margin: "17pt 0 12pt", paddingLeft: pt(9) }}>
          <StudentField label="Ad. No" value={data.admissionNumber} />
          <StudentField label="Name" value={data.studentName} />
          <StudentField label="Class" value={data.header.className} />
          <StudentField label="Mentor" value={data.header.mentor} />
        </div>

        {data.tracks.length === 0 ? (
          <div style={{ ...VALUE, border: `0.8pt dashed ${COLOR.line}`, padding: "24pt 0", textAlign: "center", color: "#6b7280" }}>
            No exam marks found for this student in this examination.
          </div>
        ) : (
          data.tracks.map((t) => <TrackSection key={t.track} t={t} />)
        )}

        {/* Footer: Remarks, then the signature labels */}
        <div style={{ ...VALUE, fontSize: pt(11), color: COLOR.studentLabel, marginTop: pt(38), paddingLeft: pt(16) }}>
          <p>
            Remarks
            {remarks && <span style={{ marginLeft: pt(12), color: COLOR.text }}>{remarks}</span>}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center", marginTop: pt(20) }}>
            <p>Class teacher</p>
            <p>Guardian</p>
            <p>Principal</p>
          </div>
        </div>
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
@media print {
  @page { size: A4; margin: 0; }
  body * { visibility: hidden; }
  #progress-card, #progress-card * { visibility: visible; }
  #progress-card { position: absolute; left: 0; top: 0; margin: 0 !important; }
  #progress-card, #progress-card * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`,
        }}
      />
    </div>
  );
}
