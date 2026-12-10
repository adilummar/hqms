"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { HIFZ_LEVELS, HIFZ_LEVEL_LABEL, levelForBatch, type HifzLevel, type HifzLevelPeriod } from "@/lib/hifz/level-rules";
import { saveSubJuniorBatch, removeSubJuniorPeriod, setStudentRankingBatch } from "@/lib/actions/hifz-levels";

export interface LevelStudentRow {
  id: string;
  name: string;
  admissionNumber: string;
  className: string;
  batch: number | null;
  rankedWithBatch: number | null;
  overridden: boolean;
  level: HifzLevel | null;
}

const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function HifzLevelsManager({
  batches,
  periods,
  currentSubJunior,
  usingDefault,
  today,
  students,
}: {
  batches: { n: number; label: string }[];
  periods: HifzLevelPeriod[];
  currentSubJunior: number | null;
  usingDefault: boolean;
  today: string;
  students: LevelStudentRow[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [batch, setBatch] = useState<string>(currentSubJunior ? String(currentSubJunior) : "");
  const [from, setFrom] = useState(today);
  const [filter, setFilter] = useState<"all" | HifzLevel | "none">("all");
  const [busyStudent, setBusyStudent] = useState<string | null>(null);

  const preview = useMemo(() => {
    const ref = batch ? Number(batch) : null;
    return batches.map((b) => ({ ...b, level: levelForBatch(b.n, ref) }));
  }, [batch, batches]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: students.length, none: 0, sub_junior: 0, junior: 0, senior: 0 };
    for (const s of students) c[s.level ?? "none"]++;
    return c;
  }, [students]);

  const shown = students.filter((s) => filter === "all" || (filter === "none" ? !s.level : s.level === filter));

  const saveRef = () =>
    start(async () => {
      const r = await saveSubJuniorBatch({ batchNumber: Number(batch), from });
      if (r.success) { toast.success("Levels updated"); router.refresh(); } else toast.error(r.error);
    });

  const removePeriod = (d: string) =>
    start(async () => {
      const r = await removeSubJuniorPeriod(d);
      if (r.success) { toast.success("Removed"); router.refresh(); }
    });

  const setOverride = (studentId: string, value: string) => {
    setBusyStudent(studentId);
    start(async () => {
      const r = await setStudentRankingBatch({ studentId, batchNumber: value === "" ? null : Number(value) });
      setBusyStudent(null);
      if (r.success) { toast.success("Saved"); router.refresh(); } else toast.error(r.error);
    });
  };

  const levelBadge = (l: HifzLevel | null) =>
    l ? <Badge variant="outline">{HIFZ_LEVEL_LABEL[l]}</Badge> : <span className="text-xs text-amber-700">No batch</span>;

  return (
    <div className="space-y-6">
      {/* Sub-Junior batch */}
      <section className="bg-card border border-border rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-semibold">Which batch is Sub-Junior (1st year)?</h2>
          <p className="text-sm text-muted-foreground mt-1">
            The batch just before it is Junior (2nd year), and every older batch is Senior (3rd year and above).
            When a new batch joins, choose it here and everyone moves up one level.
            {usingDefault && " Not set yet: the newest batch is used."}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm space-y-1">
            <span className="block text-xs text-muted-foreground">Sub-Junior batch</span>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="" disabled>Choose…</option>
              {[...batches].reverse().map((b) => (
                <option key={b.n} value={b.n}>{b.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm space-y-1">
            <span className="block text-xs text-muted-foreground">For exams from</span>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-44" />
          </label>
          <Button onClick={saveRef} disabled={pending || !batch || !from}>
            {pending && !busyStudent ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 text-sm">
          {preview.map((b) => (
            <span key={b.n} className="rounded-md border px-2.5 py-1">
              {b.label}: <b>{b.level ? HIFZ_LEVEL_LABEL[b.level] : "—"}</b>
            </span>
          ))}
        </div>

        {periods.length > 0 && (
          <div className="text-sm">
            <p className="text-xs text-muted-foreground mb-1">
              History: older exams keep the levels that applied on their date.
            </p>
            <ul className="divide-y rounded-md border">
              {[...periods].reverse().map((p) => (
                <li key={p.from} className="flex items-center justify-between px-3 py-1.5">
                  <span>From <b>{fmtDate(p.from)}</b>: Sub-Junior = <b>Batch {p.subJuniorBatch}</b></span>
                  <button
                    type="button"
                    onClick={() => removePeriod(p.from)}
                    disabled={pending}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Students */}
      <section className="bg-card border border-border rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-semibold">Students and their level today</h2>
          <p className="text-sm text-muted-foreground mt-1">
            For a student who repeats a year or joined late, choose the batch they should be ranked with.
            The choice moves up with that batch every year.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", ...HIFZ_LEVELS, "none"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setFilter(l)}
              className={`h-8 rounded-md border px-3 text-sm font-medium ${
                filter === l ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
              }`}
            >
              {l === "all" ? "All" : l === "none" ? "No batch" : HIFZ_LEVEL_LABEL[l]}{" "}
              <span className="opacity-70">({counts[l]})</span>
            </button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Student</th>
                <th className="px-3 py-2 font-medium">Class</th>
                <th className="px-3 py-2 font-medium">Own batch</th>
                <th className="px-3 py-2 font-medium">Rank with batch</th>
                <th className="px-3 py-2 font-medium">Level</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {s.name}
                    {s.admissionNumber && <span className="ml-1 text-xs text-muted-foreground">#{s.admissionNumber}</span>}
                  </td>
                  <td className="px-3 py-2">{s.className}</td>
                  <td className="px-3 py-2">{s.batch ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-2">
                      <select
                        value={s.overridden ? String(s.rankedWithBatch) : ""}
                        onChange={(e) => setOverride(s.id, e.target.value)}
                        disabled={pending}
                        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                      >
                        <option value="">Own batch</option>
                        {[...batches].reverse().map((b) => (
                          <option key={b.n} value={b.n}>{b.label}</option>
                        ))}
                      </select>
                      {busyStudent === s.id && <Loader2 className="h-4 w-4 animate-spin" />}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {levelBadge(s.level)}
                    {s.overridden && <span className="ml-1 text-xs text-muted-foreground">(changed)</span>}
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">No students.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
