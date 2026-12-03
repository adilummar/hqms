import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/helpers";
import { LeaveTrackerTabs } from "@/components/leave-tracker/LeaveTrackerTabs";
import type { ReactNode } from "react";

export default async function LeaveTrackerLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="space-y-0">
      {/* Tab bar (keeps the selected leave period when switching tabs) */}
      <div className="border-b border-border mb-6">
        <Suspense fallback={<div className="h-11" />}>
          <LeaveTrackerTabs />
        </Suspense>
      </div>
      {children}
    </div>
  );
}
