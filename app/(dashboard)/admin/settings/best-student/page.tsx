import { requireRole } from "@/lib/auth/helpers";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/layout/page-header";
import { BestStudentScoringForm } from "@/components/settings/best-student-scoring-form";
import {
  BEST_STUDENT_SETTINGS_KEY,
  BEST_STUDENT_ENABLED_KEY,
  DEFAULT_BEST_STUDENT_SCORING,
  isBestStudentScoringEnabled,
  parseBestStudentScoring,
} from "@/lib/reports/best-student-scoring";
import { BestStudentScoringToggle } from "@/components/settings/best-student-scoring-toggle";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Best Student Marks | Settings" };

export default async function BestStudentSettingsPage() {
  await requireRole(["super_admin", "admin"]);

  const [row, enabledRow] = await Promise.all([
    db.query.settings.findFirst({ where: eq(settings.key, BEST_STUDENT_SETTINGS_KEY) }),
    db.query.settings.findFirst({ where: eq(settings.key, BEST_STUDENT_ENABLED_KEY) }),
  ]);
  const saved = parseBestStudentScoring(row?.value);
  const enabled = isBestStudentScoringEnabled(enabledRow?.value);

  return (
    <div>
      <PageHeader
        title="Best Student Marks"
        description="Set how many marks each metric earns when ranking the best student"
        breadcrumbs={[
          { label: "Admin" },
          { label: "Settings", href: "/admin/settings" },
          { label: "Best Student Marks" },
        ]}
      />
      {saved && (
        <div className="mb-6">
          <BestStudentScoringToggle initialEnabled={enabled} />
        </div>
      )}
      <div className="bg-card border border-border rounded-lg p-5 mb-6">
        {saved ? (
          enabled ? (
            <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2 mb-4">
              Configured and on. The Best Student report ranks students by these marks.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground bg-muted border border-border rounded px-3 py-2 mb-4">
              Configured but turned off. Marks are kept; turn the switch on to rank students again.
            </p>
          )
        ) : (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-300 rounded px-3 py-2 mb-4">
            Not configured yet. The Best Student report shows raw metrics only. Review the suggested
            values below and save to turn on marks and ranking.
          </p>
        )}
        <BestStudentScoringForm initial={saved ?? DEFAULT_BEST_STUDENT_SCORING} />
      </div>
      <div className="bg-muted/30 border border-border rounded-lg p-4 text-xs text-muted-foreground space-y-1">
        <p className="font-medium text-foreground">How total marks are calculated</p>
        <p>
          (Juz × study marks) + (attendance % × attendance marks) + (blue stars × blue marks)
          − (black stars × black marks) − (school leave days × leave marks) + (holiday days × holiday marks)
        </p>
        <p>
          Students are ranked highest total first. View the{" "}
          <Link href="/admin/reports/best-student" className="underline">Best Student report</Link>.
        </p>
      </div>
    </div>
  );
}
