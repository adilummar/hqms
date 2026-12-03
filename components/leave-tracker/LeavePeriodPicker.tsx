"use client";

import { usePathname, useRouter } from "next/navigation";
import { Download } from "lucide-react";
import type { LeavePeriodOption } from "@/lib/leave-tracker/admin-view";

function fmt(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function LeavePeriodPicker({ periods, currentId }: { periods: LeavePeriodOption[]; currentId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const current = periods.find((p) => p.id === currentId);

  return (
    <div className="bg-card border border-border rounded-lg p-4 mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 flex-1 max-w-md">
        <label htmlFor="leave-period" className="block text-xs text-muted-foreground mb-1">Leave period</label>
        <select
          id="leave-period"
          value={currentId}
          onChange={(e) => router.push(`${pathname}?period=${encodeURIComponent(e.target.value)}`)}
          className="h-9 w-full px-3 text-sm border border-border rounded-sm bg-background"
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({fmt(p.startDate)} – {fmt(p.endDate)}){p.isActive ? " · Active" : ""}
            </option>
          ))}
        </select>
        {current && !current.isActive && (
          <p className="text-xs text-muted-foreground mt-1">Viewing a past (inactive) period. Parents can no longer fill it in.</p>
        )}
      </div>
      <a
        href={`/admin/leave-tracker/export?period=${encodeURIComponent(currentId)}`}
        className="inline-flex items-center gap-2 h-9 px-4 border border-border rounded-sm text-sm font-medium hover:bg-muted"
      >
        <Download className="h-4 w-4" /> Export to Excel (CSV)
      </a>
    </div>
  );
}
