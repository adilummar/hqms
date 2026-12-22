"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { getProgressCardDefaults, type ProgressCardDefaults } from "@/lib/actions/progress-cards";
import { saveCardTeachers } from "@/lib/actions/progress-cards-bulk";
import { saveHifzExamResults } from "@/lib/actions/exams";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface CardDetails {
  toBeObtained: string;
  memorizedJuz: string;
  hifzRemarks: string;
  mentor: string;
  madrasaTeacher: string;
  schoolTeacher: string;
}

interface Props {
  examinationId: string;
  students: { id: string; label: string }[];
  studentId: string | null;
  /** Details currently applied to the card on screen (from the URL). */
  current: Partial<CardDetails>;
}

const input =
  "w-full h-10 px-3 rounded-md border border-input bg-background text-sm outline-none focus:ring-1 focus:ring-primary/30";

// Teacher names are saved per exam and class on the server. Names typed before that existed were
// remembered on this device only; they are still offered when nothing is saved yet.
const memKey = (kind: string, className: string) => `hqms.progressCard.${kind}.${className}`;
function remember(kind: string, className: string): string {
  try { return localStorage.getItem(memKey(kind, className)) ?? ""; } catch { return ""; }
}

export function ProgressCardControls({ examinationId, students, studentId, current }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState(studentId ?? "");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [defaults, setDefaults] = useState<ProgressCardDefaults | null>(null);
  const [form, setForm] = useState<CardDetails>({ toBeObtained: "", memorizedJuz: "", hifzRemarks: "", mentor: "", madrasaTeacher: "", schoolTeacher: "" });

  async function openDialog(forStudent: string) {
    if (!forStudent) { toast.error("Select a student first"); return; }
    setLoading(true);
    const res = await getProgressCardDefaults(examinationId, forStudent);
    setLoading(false);
    if (!res.success) { toast.error(res.error ?? "Could not load student details"); return; }
    const d = res.defaults;
    const offer = (kind: string, classId: string | null, className: string, name: string) =>
      classId && d.enteredClassIds.includes(classId) ? name : remember(kind, className) || name;
    const sameStudent = forStudent === studentId;
    setDefaults(d);
    setForm({
      toBeObtained: (sameStudent && current.toBeObtained) || d.toBeObtained,
      memorizedJuz: (sameStudent && current.memorizedJuz) || d.memorizedJuz,
      hifzRemarks: d.hifzRemarks,
      mentor: (sameStudent && current.mentor) || d.mentor,
      madrasaTeacher: (sameStudent && current.madrasaTeacher) || offer("madrasa", d.madrasaClassId, d.madrasaClass, d.madrasaTeacher),
      schoolTeacher: (sameStudent && current.schoolTeacher) || offer("school", d.schoolClassId, d.schoolClass, d.schoolTeacher),
    });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!defaults) return;
    if (defaults.hasHifz && !form.toBeObtained.trim()) { toast.error("Enter the Juz to be obtained"); return; }
    if (defaults.hasMadrasa && !form.madrasaTeacher.trim()) { toast.error("Enter the Madrasa class teacher"); return; }
    if (defaults.hasSchool && !form.schoolTeacher.trim()) { toast.error("Enter the School class teacher"); return; }

    // Hifz Juz values belong to the Hifz exam: save them there (unless results are published/locked).
    let juzSaved = false;
    const juzChanged =
      form.toBeObtained.trim() !== defaults.toBeObtained ||
      form.memorizedJuz.trim() !== defaults.memorizedJuz ||
      form.hifzRemarks.trim() !== defaults.hifzRemarks;
    if (defaults.hifzSessionId && !defaults.hifzPublished && juzChanged) {
      setSaving(true);
      const res = await saveHifzExamResults({
        examSessionId: defaults.hifzSessionId,
        rows: [{
          studentId: selected,
          juzToObtain: form.toBeObtained.trim(),
          juzMemorized: form.memorizedJuz.trim(),
          remarks: form.hifzRemarks.trim() || null,
        }],
      });
      setSaving(false);
      if (res.success) juzSaved = true;
      else if (res.error?.includes("0010 migration")) toast.warning("Juz values used for this card only: the database update (migration 0010) is not applied yet.");
      else { toast.error(res.error ?? "Could not save Juz values"); return; }
    }

    // Teacher names belong to the class: save them for every card of this exam.
    const teachers = [
      { classId: defaults.hifzClassId, name: form.mentor.trim(), was: defaults.mentor },
      { classId: defaults.madrasaClassId, name: form.madrasaTeacher.trim(), was: defaults.madrasaTeacher },
      { classId: defaults.schoolClassId, name: form.schoolTeacher.trim(), was: defaults.schoolTeacher },
    ].flatMap((t) => (t.classId && t.name !== t.was ? [{ classId: t.classId, name: t.name }] : []));
    if (teachers.length > 0) {
      setSaving(true);
      const res = await saveCardTeachers({ examinationId, teachers });
      setSaving(false);
      if (!res.success) { toast.error(`Class teachers not saved: ${res.error}`); return; }
    }

    const p = new URLSearchParams({ studentId: selected });
    // Values that could not be saved to the exam (published/locked or migration pending) travel in the URL for this print only.
    const persisted = juzSaved || (!juzChanged && !!defaults.hifzSessionId);
    if (!persisted) {
      if (form.toBeObtained.trim()) p.set("obtained", form.toBeObtained.trim());
      if (form.memorizedJuz.trim()) p.set("memorized", form.memorizedJuz.trim());
    }
    setOpen(false);
    // Saved values are read by the page itself, so the same address only needs a refresh. Never both:
    // a refresh right after a push leaves the navigation hanging.
    const query = `?${p.toString()}`;
    if (window.location.search === query) router.refresh();
    else router.push(`/admin/exams/${examinationId}/progress-cards${query}`);
  }

  const set = (k: keyof CardDetails) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <div className="bg-card border border-border p-4 rounded-lg flex flex-wrap items-end gap-4 mb-8">
        <div className="flex-1 max-w-sm">
          <label className="block text-sm font-medium text-foreground mb-1.5">Select Student</label>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm outline-none"
          >
            <option value="" disabled>Select a student...</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <button
          type="button"
          onClick={() => openDialog(selected)}
          disabled={loading || !selected}
          className="h-10 px-4 bg-primary text-primary-foreground text-sm font-medium rounded-md disabled:opacity-50 flex items-center gap-2"
        >
          {loading && <Loader2 size={14} className="animate-spin" />} Generate
        </button>
        {studentId && selected === studentId && (
          <button
            type="button"
            onClick={() => openDialog(studentId)}
            disabled={loading}
            className="h-10 px-3 border border-border rounded-md text-sm flex items-center gap-1.5 hover:bg-muted disabled:opacity-50"
          >
            <Pencil size={14} /> Edit card details
          </button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[460px]">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Before generating the progress card</DialogTitle>
              <DialogDescription>
                These details are printed on the card. Pre-filled values can be changed.
              </DialogDescription>
            </DialogHeader>

            {defaults && (
              <div className="space-y-3">
                {defaults.hifzSessionId && (
                  <div className="rounded-md border border-border p-3 space-y-3 bg-muted/20">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hifz exam</p>
                    {defaults.hifzPublished && (
                      <p className="text-[11px] text-amber-600">
                        Hifz results are published and locked, so these Juz values are used for this card only and are not saved.
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium mb-1">Juz to be Obtained{defaults.hasHifz && <span className="text-red-500"> *</span>}</label>
                        <input className={input} value={form.toBeObtained} onChange={set("toBeObtained")} placeholder="e.g. 22" inputMode="decimal" autoFocus />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Juz Memorized</label>
                        <input className={input} value={form.memorizedJuz} onChange={set("memorizedJuz")} placeholder="e.g. 19" inputMode="decimal" />
                      </div>
                    </div>
                    {defaults.progressHint !== null && (
                      <p className="text-[11px] text-muted-foreground">
                        For reference: daily Hifz progress shows {defaults.progressHint} Juz completed. This is not copied into the exam result.
                      </p>
                    )}
                    {!defaults.hifzPublished && (
                      <div>
                        <label className="block text-sm font-medium mb-1">Hifz remarks (optional)</label>
                        <input className={input} value={form.hifzRemarks} onChange={set("hifzRemarks")} maxLength={300} />
                      </div>
                    )}
                  </div>
                )}
                {defaults.hasHifzClass && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Mentor</label>
                    <input className={input} value={form.mentor} onChange={set("mentor")} placeholder="Hifz class teacher" />
                  </div>
                )}
                {defaults.hasMadrasa && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Madrasa class teacher ({defaults.madrasaClass}) <span className="text-red-500">*</span></label>
                    <input className={input} value={form.madrasaTeacher} onChange={set("madrasaTeacher")} placeholder="e.g. Hafiz Irshad Hudawi" />
                  </div>
                )}
                {defaults.hasSchool && (
                  <div>
                    <label className="block text-sm font-medium mb-1">School class teacher ({defaults.schoolClass}) <span className="text-red-500">*</span></label>
                    <input className={input} value={form.schoolTeacher} onChange={set("schoolTeacher")} placeholder="e.g. Abdul Rasheed Hudawi" />
                  </div>
                )}
                {(defaults.hasHifzClass || defaults.hasMadrasa || defaults.hasSchool) && (
                  <p className="text-[11px] text-muted-foreground">Teacher names are saved for the whole class in this exam.</p>
                )}
                {!defaults.hasHifz && !defaults.hifzSessionId && !defaults.hasMadrasa && !defaults.hasSchool && (
                  <p className="text-sm text-muted-foreground">
                    This student has no classes with exam subjects in this examination, so the card will be empty.
                  </p>
                )}
              </div>
            )}

            <DialogFooter>
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm border border-border rounded-md hover:bg-muted">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md disabled:opacity-60">{saving ? "Saving…" : "Generate card"}</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
