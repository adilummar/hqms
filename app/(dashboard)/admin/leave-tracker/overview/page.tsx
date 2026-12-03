import { requireAdmin } from "@/lib/auth/helpers";
import { getAllLeaveResponses, getStudentsForLeaveTracker, getLeaveActivities } from "@/lib/actions/leave-tracker";
import { resolveLeavePeriod } from "@/lib/leave-tracker/admin-view";
import { LeavePeriodPicker } from "@/components/leave-tracker/LeavePeriodPicker";
import { PageHeader } from "@/components/layout/page-header";
import { LeaveOverviewClient } from "@/components/leave-tracker/LeaveOverviewClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Leave Tracker — Overview" };

export default async function LeaveOverviewPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  await requireAdmin();

  const { period: requested } = await searchParams;
  const [{ period, periods }, students, activities] = await Promise.all([
    resolveLeavePeriod(requested),
    getStudentsForLeaveTracker(),
    getLeaveActivities(),
  ]);

  if (!period) {
    return (
      <div>
        <PageHeader title="Leave Tracker" description="Overview" />
        <div className="bg-card border border-border rounded-lg p-8 text-center">
          <p className="text-muted-foreground">No leave periods yet. Go to Settings to create and activate one.</p>
        </div>
      </div>
    );
  }

  const responses = await getAllLeaveResponses(period.id);

  return (
    <div>
      <PageHeader title="Leave Tracker" description={period.name} />
      <LeavePeriodPicker periods={periods} currentId={period.id} />
      <LeaveOverviewClient
        key={period.id}
        period={period as any}
        students={students as any}
        activities={activities}
        responses={responses as any}
      />
    </div>
  );
}
