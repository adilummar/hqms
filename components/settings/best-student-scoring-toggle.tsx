"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setBestStudentScoringEnabled } from "@/lib/actions/best-student-settings";

export function BestStudentScoringToggle({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    const next = !enabled;
    startTransition(async () => {
      const res = await setBestStudentScoringEnabled(next);
      if (res.success) {
        setEnabled(res.enabled);
        toast.success(
          res.enabled
            ? "Best Student marks turned on: the report ranks students"
            : "Best Student marks turned off: the report shows raw metrics only"
        );
      } else {
        toast.error(res.error ?? "Failed to update setting");
      }
    });
  };

  return (
    <div className="flex items-center justify-between p-4 bg-card border border-border rounded-lg">
      <div>
        <p className="font-medium text-sm">Best Student marks &amp; ranking</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {enabled
            ? "On: the Best Student report shows total marks and ranks"
            : "Off: the Best Student report shows raw metrics only (your marks are kept)"}
        </p>
      </div>

      <button
        onClick={handleToggle}
        disabled={isPending}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
          enabled ? "bg-green-500" : "bg-muted"
        }`}
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle Best Student marks"
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
            enabled ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
