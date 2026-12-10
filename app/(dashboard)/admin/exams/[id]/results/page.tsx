import { requireAdmin } from "@/lib/auth/helpers";
import { db } from "@/lib/db";
import { examSessions, examSubjects, classes, academicYears } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { ClassResultReport } from "@/components/exams/class-result-report";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getHifzLevelResults } from "@/lib/exams/hifz-level-results";
import { HifzLevelResultsTable } from "@/components/exams/hifz-level-results-table";

export default async function AdminExamResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const exam = await db.query.examSessions.findFirst({
    where: eq(examSessions.id, id),
  });

  if (!exam) notFound();

  // Find all subjects for this exam to know which classes are involved
  const subjects = await db.query.examSubjects.findMany({
    where: eq(examSubjects.examSessionId, id),
  });

  const classIds = [...new Set(subjects.map(s => s.classId))];

  let examClasses: typeof classes.$inferSelect[] = [];
  if (classIds.length > 0) {
    examClasses = await db.query.classes.findMany({
      where: inArray(classes.id, classIds),
    });
    // Sort classes by name
    examClasses.sort((a, b) => a.name.localeCompare(b.name));
  }

  const isHifz = exam.track === "hifz";

  // Two classes can share a name (e.g. "HA" of different academic years). Add the year to the
  // tab label in that case so the tabs are not two identical buttons.
  const yearIds = [...new Set(examClasses.map(c => c.academicYearId).filter(Boolean))] as string[];
  const years = yearIds.length > 0
    ? await db.query.academicYears.findMany({ where: inArray(academicYears.id, yearIds) })
    : [];
  const yearLabel = new Map(years.map(y => [y.id, y.label]));
  const nameCount = new Map<string, number>();
  for (const c of examClasses) nameCount.set(c.name, (nameCount.get(c.name) ?? 0) + 1);
  const tabLabel = (c: typeof classes.$inferSelect) =>
    (nameCount.get(c.name) ?? 0) > 1 && c.academicYearId && yearLabel.get(c.academicYearId)
      ? `${c.name} (${yearLabel.get(c.academicYearId)})`
      : c.name;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/admin/exams/${exam.id}`} className={buttonVariants({ variant: "outline", size: "icon" })}>
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <PageHeader
          title={`Results: ${exam.name}`}
          description={`${exam.track} track`}
        />
      </div>

      {examClasses.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
          No classes have subjects assigned to this exam yet.
        </div>
      ) : (
        <Tabs defaultValue={isHifz ? "all" : examClasses[0].id} className="space-y-4">
          <TabsList className="flex flex-wrap h-auto group-data-[orientation=horizontal]/tabs:h-auto w-full justify-start gap-2 bg-transparent p-0">
            {isHifz && (
              <TabsTrigger
                value="all"
                className="flex-none h-9 px-4 border border-border data-active:bg-primary data-active:text-primary-foreground data-active:border-primary"
              >
                All classes
              </TabsTrigger>
            )}
            {examClasses.map(cls => (
              <TabsTrigger
                key={cls.id}
                value={cls.id}
                className="flex-none h-9 px-4 border border-border data-active:bg-primary data-active:text-primary-foreground data-active:border-primary"
              >
                {tabLabel(cls)}
              </TabsTrigger>
            ))}
          </TabsList>

          {isHifz && (
            <TabsContent value="all" className="mt-2 min-w-0">
              <h3 className="font-semibold text-lg mb-4">All Hifz classes — ranked by level</h3>
              <HifzLevelResultsTable data={await getHifzLevelResults(exam.id)} allClasses />
            </TabsContent>
          )}
          {examClasses.map(cls => (
            <TabsContent key={cls.id} value={cls.id} className="mt-2 min-w-0">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                <h3 className="font-semibold text-lg">{tabLabel(cls)} — Full Results</h3>
                <Link href={`/admin/exams/${exam.id}/marks/${cls.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  View/Edit Marks
                </Link>
              </div>
              <ClassResultReport examSessionId={exam.id} classId={cls.id} />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
