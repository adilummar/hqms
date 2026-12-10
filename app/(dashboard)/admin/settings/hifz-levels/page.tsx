import { requireRole } from "@/lib/auth/helpers";
import { db } from "@/lib/db";
import { batches, enrollments, classes, students } from "@/lib/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/layout/page-header";
import { enrollmentStudentIsActive } from "@/lib/students/active";
import { loadLevelConfig, loadStudentLevels, newestBatchNumber, subJuniorBatchOn, todayStr } from "@/lib/hifz/levels";
import { HifzLevelsManager, type LevelStudentRow } from "@/components/settings/hifz-levels-manager";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Hifz Levels | Settings" };

export default async function HifzLevelsSettingsPage() {
  await requireRole(["super_admin", "admin"]);

  const [config, newest, batchRows, hifzStudents] = await Promise.all([
    loadLevelConfig(),
    newestBatchNumber(),
    db.select({ n: batches.batchNumber, label: batches.label }).from(batches).orderBy(asc(batches.batchNumber)),
    // Active students in active Hifz classes
    db
      .select({
        id: students.id,
        firstName: students.firstName,
        lastName: students.lastName,
        admissionNumber: students.admissionNumber,
        className: classes.name,
      })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(and(eq(classes.track, "hifz"), eq(enrollments.status, "active"), enrollmentStudentIsActive())),
  ]);

  const today = todayStr();
  const levels = await loadStudentLevels(hifzStudents.map((s) => s.id), today);
  const seen = new Set<string>();
  const rows: LevelStudentRow[] = [];
  for (const s of hifzStudents) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    const l = levels.get(s.id);
    rows.push({
      id: s.id,
      name: `${s.firstName} ${s.lastName ?? ""}`.trim(),
      admissionNumber: s.admissionNumber ?? "",
      className: s.className,
      batch: l?.batch ?? null,
      rankedWithBatch: l?.rankedWithBatch ?? null,
      overridden: l?.overridden ?? false,
      level: l?.level ?? null,
    });
  }
  rows.sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader
        title="Hifz Levels"
        description="Sub-Junior, Junior and Senior levels used to rank Hifz exam results"
        breadcrumbs={[
          { label: "Admin" },
          { label: "Settings", href: "/admin/settings" },
          { label: "Hifz Levels" },
        ]}
      />
      <HifzLevelsManager
        batches={batchRows}
        periods={config.periods}
        currentSubJunior={subJuniorBatchOn(config, today, newest)}
        usingDefault={config.periods.length === 0}
        today={today}
        students={rows}
      />
    </div>
  );
}
