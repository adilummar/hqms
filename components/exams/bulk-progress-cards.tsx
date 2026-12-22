"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Download, FileArchive, FileText, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  getBulkProgressCardRoster,
  renderClassProgressCards,
  saveBulkJuzToBeObtained,
  saveCardTeachers,
  type BulkRosterHifz,
  type BulkRosterRow,
  type CardTeacherRow,
  type RenderedCard,
} from "@/lib/actions/progress-cards-bulk";
import { classForShortcut, classOptionLabel, uniqueName } from "@/lib/exams/progress-card-view";

type Track = "school" | "madrasa" | "hifz";
interface Props {
  years: { id: string; label: string }[];
  exams: { id: string; name: string; academicYearId: string }[];
  classOptions: { examinationId: string; track: Track; classId: string; className: string; studentCount: number }[];
}

const BATCH = 5; // students per server request (keeps every request short)
const selectCls =
  "h-9 w-full px-3 text-sm border border-border rounded-sm bg-background focus:outline-none focus:ring-1 focus:ring-foreground disabled:opacity-50";
const TRACK_LABEL: Record<Track, string> = { school: "School", madrasa: "Madrasa", hifz: "Hifz" };

function b64ToBytes(b64: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
const slug = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
/** Hifz classes offered as one-click shortcuts */
const QUICK_CLASSES = ["HA", "HB", "HC"];
const TRACK_ORDER: Track[] = ["hifz", "madrasa", "school"];
/** Blank (prints "—"), or a Juz amount 0–30 in whole or half steps (same rule as the server) */
const isValidJuz = (v: string) => {
  const t = v.trim();
  if (t === "") return true;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 30 && Math.round(n * 2) === n * 2;
};

export function BulkProgressCards({ years, exams, classOptions }: Props) {
  const [yearId, setYearId] = useState("");
  const [examId, setExamId] = useState("");
  const [track, setTrack] = useState<Track | "">("");
  const [classId, setClassId] = useState("");

  const [roster, setRoster] = useState<BulkRosterRow[] | null>(null);
  const [hifzInfo, setHifzInfo] = useState<BulkRosterHifz | null>(null);
  /** Hifz: "Juz to be obtained" typed per student */
  const [juz, setJuz] = useState<Record<string, string>>({});
  /** Classes on these students' cards, and the teacher name typed for each */
  const [teachers, setTeachers] = useState<CardTeacherRow[]>([]);
  const [teacherNames, setTeacherNames] = useState<Record<string, string>>({});
  const [savingTeachers, setSavingTeachers] = useState(false);
  /** One "Juz to be obtained" to copy to every selected student */
  const [juzForAll, setJuzForAll] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<RenderedCard[]>([]);
  const req = useRef(0);

  const yearExams = exams.filter((e) => e.academicYearId === yearId);
  const examTracks = useMemo(
    () => [...new Set(classOptions.filter((c) => c.examinationId === examId).map((c) => c.track))] as Track[],
    [classOptions, examId]
  );
  const examClasses = classOptions.filter((c) => c.examinationId === examId);
  const classes = examClasses.filter((c) => !track || c.track === track);
  const year = years.find((y) => y.id === yearId);
  const cls = examClasses.find((c) => c.classId === classId);
  const isHifz = cls?.track === "hifz";
  const quickClasses = QUICK_CLASSES.map((n) => classForShortcut(examClasses, "hifz", n)).filter(
    (c): c is (typeof examClasses)[number] => !!c
  );

  const reset = (from: "year" | "exam" | "track" | "class") => {
    req.current++;
    if (from === "year") { setExamId(""); }
    if (from === "year" || from === "exam") { setTrack(""); }
    if (from !== "class") { setClassId(""); }
    setRoster(null); setHifzInfo(null); setJuz({}); setJuzForAll(""); setTeachers([]); setTeacherNames({}); setSelected(new Set()); setResults([]); setError(null); setQuery("");
  };

  function pickClass(id: string) {
    reset("class");
    setClassId(id);
    const c = examClasses.find((x) => x.classId === id);
    if (c) setTrack(c.track);
    if (id) void loadRoster(examId, id);
  }

  async function loadRoster(e: string, c: string) {
    const id = ++req.current;
    setLoadingRoster(true);
    const r = await getBulkProgressCardRoster({ examinationId: e, classId: c });
    if (id !== req.current) return; // selection changed while loading
    setLoadingRoster(false);
    if (!r.success) { setError(r.error); setRoster(null); return; }
    setRoster(r.rows);
    setHifzInfo(r.hifz);
    setTeachers(r.teachers);
    setTeacherNames(Object.fromEntries(r.teachers.map((t) => [t.classId, t.name])));
    // Pre-fill: value stored for this exam, else the student's annual Hifz target
    setJuz(Object.fromEntries(r.rows.map((x) => [x.id, x.toBeObtained || x.suggestedToBeObtained || ""])));
    setSelected(new Set(r.rows.map((x) => x.id)));
  }

  const changedTeachers = teachers.filter((t) => (teacherNames[t.classId] ?? "").trim() !== t.name);

  /** Saves changed class teacher names to the exam. False = not saved (cards would show the old names). */
  async function saveTeachers(): Promise<boolean> {
    if (changedTeachers.length === 0) return true;
    setSavingTeachers(true);
    try {
      const names = new Map(changedTeachers.map((t) => [t.classId, (teacherNames[t.classId] ?? "").trim()]));
      const res = await saveCardTeachers({ examinationId: examId, teachers: [...names].map(([id, name]) => ({ classId: id, name })) });
      if (!res.success) { toast.error(`Class teachers not saved: ${res.error}`); return false; }
      setTeachers((prev) => prev.map((t) => (names.has(t.classId) ? { ...t, name: names.get(t.classId)! } : t)));
      setResults([]); // cards already generated carry the old names
      return true;
    } catch {
      toast.error("Class teachers not saved: request failed");
      return false;
    } finally {
      setSavingTeachers(false);
    }
  }

  /** Hifz: checks typed values are valid (blank is allowed), saves changed values to the exam when allowed. */
  async function prepareJuz(ids: string[]): Promise<Record<string, string> | null> {
    if (!isHifz || !roster) return {};
    const bad = ids.filter((id) => !isValidJuz(juz[id] ?? ""));
    if (bad.length) {
      const names = bad.slice(0, 3).map((id) => roster.find((r) => r.id === id)?.name).join(", ");
      toast.error(`Enter a valid Juz to be obtained (0–30, whole or half) for ${bad.length} student${bad.length === 1 ? "" : "s"}: ${names}${bad.length > 3 ? "…" : ""}`);
      return null;
    }
    const map = Object.fromEntries(ids.map((id) => [id, (juz[id] ?? "").trim()]));
    const changed = ids.filter((id) => {
      const stored = roster.find((r) => r.id === id)?.toBeObtained ?? "";
      return map[id] === "" || stored === "" ? map[id] !== stored : Number(map[id]) !== Number(stored);
    });
    if (hifzInfo?.canSave && changed.length) {
      const res = await saveBulkJuzToBeObtained({
        examinationId: examId,
        classId,
        values: changed.map((id) => ({ studentId: id, toBeObtained: map[id] })),
      });
      if (!res.success) {
        toast.warning(`Juz values used on these cards only (not saved): ${res.error}`);
      } else {
        setRoster((prev) => prev?.map((r) => (changed.includes(r.id) ? { ...r, toBeObtained: map[r.id] } : r)) ?? prev);
      }
    }
    return map;
  }

  /** Copies one value to every selected student (typed values are replaced). */
  function fillJuz() {
    if (!juzForAll.trim() || !isValidJuz(juzForAll)) { toast.error("Enter a Juz amount from 0 to 30, whole or half"); return; }
    setJuz((p) => ({ ...p, ...Object.fromEntries([...selected].map((id) => [id, juzForAll.trim()])) }));
  }
  const blankJuz = isHifz ? [...selected].filter((id) => !(juz[id] ?? "").trim()).length : 0;

  const q = query.trim().toLowerCase();
  const visible = (roster ?? []).filter((s) => !q || s.name.toLowerCase().includes(q) || s.admissionNumber.toLowerCase().includes(q));
  const allVisibleSelected = visible.length > 0 && visible.every((s) => selected.has(s.id));

  async function generate(only?: string[]) {
    if (!roster) return;
    const ids = only ?? roster.filter((r) => selected.has(r.id)).map((r) => r.id);
    if (ids.length === 0) return;
    setRunning(true);
    setError(null);
    const teachersChanged = changedTeachers.length > 0;
    if (!(await saveTeachers())) { setRunning(false); return; }
    const obtain = await prepareJuz(ids);
    if (!obtain) { setRunning(false); return; }
    setProgress({ done: 0, total: ids.length });
    const kept = only && !teachersChanged ? results.filter((r) => r.ok && !only.includes(r.studentId)) : [];
    const collected: RenderedCard[] = [...kept];
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      try {
        const res = await renderClassProgressCards({
          examinationId: examId,
          classId,
          studentIds: chunk,
          ...(isHifz ? { toBeObtained: Object.fromEntries(chunk.map((id) => [id, obtain[id]])) } : {}),
        });
        if (res.success) collected.push(...res.results);
        else chunk.forEach((id) => collected.push({ studentId: id, ok: false, error: res.error }));
      } catch {
        chunk.forEach((id) => collected.push({ studentId: id, ok: false, error: "Request failed" }));
      }
      setProgress({ done: Math.min(i + BATCH, ids.length), total: ids.length });
    }
    setResults(collected);
    setRunning(false);
    const failed = collected.filter((r) => !r.ok).length;
    if (failed) toast.error(`${failed} card${failed === 1 ? "" : "s"} failed. You can retry them.`);
    else toast.success(`${collected.length} progress card${collected.length === 1 ? "" : "s"} ready`);
  }

  const okCards = results.filter((r) => r.ok && r.pdf);
  const failedCards = results.filter((r) => !r.ok);
  const nameOf = (id: string) => roster?.find((r) => r.id === id);
  const baseName = `Progress-Cards-${slug(cls?.className ?? "class")}${year ? `-${slug(year.label)}` : ""}`;

  async function downloadZip() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    const used = new Set<string>();
    for (const c of okCards) zip.file(`${uniqueName(c.fileStem ?? c.studentId, used)}.pdf`, b64ToBytes(c.pdf!));
    saveBlob(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), `${baseName}.zip`);
  }
  async function downloadCombined() {
    const { PDFDocument } = await import("pdf-lib");
    const out = await PDFDocument.create();
    for (const c of okCards) {
      const src = await PDFDocument.load(b64ToBytes(c.pdf!));
      (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p)); // one card = one page
    }
    saveBlob(new Blob([new Uint8Array(await out.save())], { type: "application/pdf" }), `${baseName}.pdf`);
  }
  const downloadOne = (c: RenderedCard) =>
    saveBlob(new Blob([b64ToBytes(c.pdf!)], { type: "application/pdf" }), `${c.fileStem ?? "progress-card"}.pdf`);

  /** Individual: generate one student's card now (with their current Juz value) and download it. */
  async function generateAndDownloadOne(studentId: string) {
    setDownloading(studentId);
    try {
      if (!(await saveTeachers())) return;
      const obtain = await prepareJuz([studentId]);
      if (!obtain) return;
      const res = await renderClassProgressCards({
        examinationId: examId,
        classId,
        studentIds: [studentId],
        ...(isHifz ? { toBeObtained: { [studentId]: obtain[studentId] } } : {}),
      });
      const card = res.success ? res.results[0] : { studentId, ok: false, error: res.error };
      setResults((prev) => [...prev.filter((r) => r.studentId !== studentId), card]);
      if (card.ok && card.pdf) downloadOne(card);
      else toast.error(card.error ?? "Card could not be generated");
    } catch {
      toast.error("Request failed");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Academic year</label>
          <select className={selectCls} value={yearId} disabled={running} onChange={(e) => { reset("year"); setYearId(e.target.value); }}>
            <option value="">Select year</option>
            {years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Examination</label>
          <select className={selectCls} value={examId} disabled={!yearId || running} onChange={(e) => { reset("exam"); setExamId(e.target.value); }}>
            <option value="">Select examination</option>
            {yearExams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Track (optional filter)</label>
          <select className={selectCls} value={track} disabled={!examId || running} onChange={(e) => { reset("track"); setTrack(e.target.value as Track | ""); }}>
            <option value="">All tracks</option>
            {examTracks.map((t) => <option key={t} value={t}>{TRACK_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Class</label>
          <select
            className={selectCls}
            value={classId}
            disabled={!examId || running}
            onChange={(e) => pickClass(e.target.value)}
          >
            <option value="">Select class</option>
            {TRACK_ORDER.filter((t) => classes.some((c) => c.track === t)).map((t) => (
              <optgroup key={t} label={TRACK_LABEL[t]}>
                {classes.filter((c) => c.track === t).map((c) => <option key={c.classId} value={c.classId}>{classOptionLabel(c, examClasses)}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {examId && quickClasses.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Hifz class:</span>
          {quickClasses.map((c) => (
            <button
              key={c.classId}
              type="button"
              disabled={running}
              onClick={() => pickClass(c.classId)}
              className={`h-8 min-w-12 px-3 rounded-sm border text-sm font-semibold font-jetbrains transition-colors disabled:opacity-50 ${
                classId === c.classId ? "bg-foreground text-background border-foreground" : "border-border hover:bg-muted"
              }`}
            >
              {c.className}
            </button>
          ))}
        </div>
      )}

      {yearId && yearExams.length === 0 && (
        <p className="text-sm text-muted-foreground">No examinations exist for this academic year.</p>
      )}
      {loadingRoster && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4"><Loader2 className="h-4 w-4 animate-spin" /> Loading students…</div>
      )}
      {error && (
        <div className="rounded-md border bg-destructive/10 text-destructive px-4 py-3 flex gap-3 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" /> {error}
        </div>
      )}

      {roster && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-4 rounded-lg border">
            <div>
              <h3 className="font-semibold">{cls?.className} — {cls ? TRACK_LABEL[cls.track] : ""}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selected.size} of {roster.length} students selected
                {roster.some((r) => !r.ready) && ` · ${roster.filter((r) => !r.ready).length} missing data`}
              </p>
            </div>
            <Button onClick={() => generate()} disabled={running || selected.size === 0}>
              {running ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
              {running ? `Generating ${progress.done}/${progress.total}…` : `Generate ${selected.size} Progress Card${selected.size === 1 ? "" : "s"}`}
            </Button>
          </div>

          {teachers.length > 0 && (
            <div className="rounded-lg border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Class teachers</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Type the mentor, Hifz Madrasa and Hifz School teachers here. Printed on every card of the class in this exam; saved when
                    you click Save teachers or generate cards.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={running || savingTeachers || changedTeachers.length === 0}
                  onClick={async () => { if (await saveTeachers()) toast.success("Class teachers saved"); }}
                >
                  {savingTeachers && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Save teachers
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {teachers.map((t) => (
                  <div key={t.classId}>
                    <label htmlFor={`teacher-${t.classId}`} className="block text-xs text-muted-foreground mb-1">
                      {t.track === "hifz" ? `Mentor (${t.className})` : `Hifz ${TRACK_LABEL[t.track]} class teacher (${t.className})`}
                    </label>
                    <Input
                      id={`teacher-${t.classId}`}
                      maxLength={100}
                      placeholder="Enter name"
                      value={teacherNames[t.classId] ?? ""}
                      disabled={running || savingTeachers}
                      onChange={(e) => setTeacherNames((p) => ({ ...p, [t.classId]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {isHifz && (
            <div className="rounded-md border bg-muted/30 px-4 py-3 text-xs text-muted-foreground space-y-1">
              <p>
                Enter the <strong className="text-foreground">Juz to be obtained</strong> for each student (0–30, whole or half Juz).
                It is printed on the progress card. Values are pre-filled from this exam, or from the student&apos;s annual Hifz target.
                It can be left blank: the card then prints &quot;—&quot;, or the annual target if the student has one.
              </p>
              <div className="flex flex-wrap items-center gap-2 py-1">
                <label htmlFor="juz-for-all" className="text-foreground">Same Juz for all selected students:</label>
                <input
                  id="juz-for-all"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={30}
                  step={0.5}
                  placeholder="Juz"
                  value={juzForAll}
                  disabled={running}
                  onChange={(e) => setJuzForAll(e.target.value)}
                  className="h-8 w-24 px-2 text-sm border border-border rounded-sm bg-background text-foreground font-jetbrains"
                />
                <Button variant="outline" size="sm" disabled={running || selected.size === 0 || !juzForAll.trim()} onClick={fillJuz}>
                  Fill {selected.size}
                </Button>
                {blankJuz > 0 && <span>{blankJuz} selected without a value</span>}
              </div>
              {hifzInfo?.canSave ? (
                <p>Changed values are saved to this exam when you generate or download cards.</p>
              ) : (
                hifzInfo?.reason && <p className="text-amber-700">{hifzInfo.reason}</p>
              )}
            </div>
          )}

          {running && (
            <div className="h-2 w-full rounded bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
            </div>
          )}

          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search name or admission no." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          {roster.length === 0 ? (
            <div className="rounded-md border border-dashed bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
              No active students are enrolled in this class.
            </div>
          ) : (
            <div className="rounded-md border bg-card overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-muted/50 border-b">
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="px-3 py-2 w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all shown"
                        checked={allVisibleSelected}
                        disabled={running}
                        onChange={(e) =>
                          setSelected((p) => {
                            const n = new Set(p);
                            visible.forEach((s) => (e.target.checked ? n.add(s.id) : n.delete(s.id)));
                            return n;
                          })
                        }
                      />
                    </th>
                    <th className="px-3 py-2 w-12">No.</th>
                    <th className="px-3 py-2">Admission No.</th>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Class</th>
                    {isHifz && <th className="px-3 py-2 w-36">Juz to be obtained</th>}
                    <th className="px-3 py-2">Card status</th>
                    <th className="px-3 py-2 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visible.map((s) => {
                    const done = results.find((r) => r.studentId === s.id);
                    return (
                      <tr key={s.id} className="hover:bg-muted/30">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Select ${s.name}`}
                            checked={selected.has(s.id)}
                            disabled={running}
                            onChange={(e) => setSelected((p) => { const n = new Set(p); e.target.checked ? n.add(s.id) : n.delete(s.id); return n; })}
                          />
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{roster.indexOf(s) + 1}</td>
                        <td className="px-3 py-2 font-jetbrains text-xs">{s.admissionNumber}</td>
                        <td className="px-3 py-2 font-medium">{s.name}</td>
                        <td className="px-3 py-2">{s.className}</td>
                        {isHifz && (
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={30}
                              step={0.5}
                              aria-label={`Juz to be obtained for ${s.name}`}
                              placeholder={s.suggestedToBeObtained || "Juz"}
                              value={juz[s.id] ?? ""}
                              disabled={running}
                              onChange={(e) => setJuz((p) => ({ ...p, [s.id]: e.target.value }))}
                              className={`h-8 w-24 px-2 text-sm border rounded-sm bg-background font-jetbrains ${
                                selected.has(s.id) && !isValidJuz(juz[s.id] ?? "") ? "border-amber-500" : "border-border"
                              }`}
                            />
                          </td>
                        )}
                        <td className="px-3 py-2">
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${s.ready ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                            {s.ready ? "Ready" : "Missing Data"}
                          </span>
                          {done && !done.ok && <span className="ml-2 text-[11px] text-destructive">{done.error}</span>}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                            disabled={running || downloading !== null}
                            title="Generate this student's card and download it"
                            onClick={() => (done?.ok && done.pdf && !isHifz ? downloadOne(done) : generateAndDownloadOne(s.id))}
                          >
                            {downloading === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr><td colSpan={isHifz ? 8 : 7} className="px-3 py-6 text-center text-muted-foreground">No students match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {results.length > 0 && !running && (
            <div className="rounded-lg border bg-card p-4 space-y-3">
              <p className="text-sm">
                <span className="font-semibold text-emerald-700">{okCards.length} generated</span>
                {failedCards.length > 0 && <span className="font-semibold text-destructive"> · {failedCards.length} failed</span>}
              </p>
              {failedCards.length > 0 && (
                <ul className="text-xs text-destructive list-disc pl-5">
                  {failedCards.map((f) => <li key={f.studentId}>{nameOf(f.studentId)?.name ?? f.studentId}: {f.error}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={downloadZip} disabled={okCards.length === 0}><FileArchive className="w-4 h-4 mr-2" /> Download all as ZIP</Button>
                <Button variant="outline" onClick={downloadCombined} disabled={okCards.length === 0}><FileText className="w-4 h-4 mr-2" /> Download combined PDF</Button>
                {failedCards.length > 0 && (
                  <Button variant="outline" onClick={() => generate(failedCards.map((f) => f.studentId))}>Retry {failedCards.length} failed</Button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
