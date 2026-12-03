"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveBestStudentScoring } from "@/lib/actions/best-student-settings";
import {
  BEST_STUDENT_FIELDS,
  DEFAULT_BEST_STUDENT_SCORING,
  type BestStudentScoring,
} from "@/lib/reports/best-student-scoring";

type FormValues = Record<keyof BestStudentScoring, string>;

function toForm(s: BestStudentScoring): FormValues {
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, String(v)])) as FormValues;
}

export function BestStudentScoringForm({ initial }: { initial: BestStudentScoring }) {
  const [values, setValues] = useState<FormValues>(() => toForm(initial));
  const [isPending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = {} as BestStudentScoring;
    for (const f of BEST_STUDENT_FIELDS) {
      const n = Number(values[f.key]);
      if (values[f.key].trim() === "" || !Number.isFinite(n) || n < 0) {
        toast.error(`${f.label}: enter a number of 0 or more`);
        return;
      }
      parsed[f.key] = n;
    }
    startTransition(async () => {
      const res = await saveBestStudentScoring(parsed);
      if (res.success) toast.success("Best Student marks saved");
      else toast.error(res.error);
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {BEST_STUDENT_FIELDS.map((f) => (
          <div key={f.key}>
            <label className="block text-sm font-medium mb-1" htmlFor={f.key}>{f.label}</label>
            <input
              id={f.key}
              type="number"
              min={0}
              step={f.step}
              required
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className="h-9 w-full px-3 text-sm border border-border rounded-sm bg-background font-jetbrains"
            />
            <p className="text-xs text-muted-foreground mt-1">{f.hint}</p>
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="h-9 px-4 bg-foreground text-background text-sm font-medium rounded-sm disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save marks"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setValues(toForm(DEFAULT_BEST_STUDENT_SCORING))}
          className="h-9 px-4 border border-border text-sm rounded-sm disabled:opacity-50"
        >
          Reset to suggested values
        </button>
      </div>
    </form>
  );
}
