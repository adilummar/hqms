import { db } from "@/lib/db";
import { examSessions, classes, examSubjects, examMarks, examGradeRules, enrollments, students as studentsTable } from "@/lib/db/schema";
import { enrollmentStudentIsActive } from "@/lib/students/active";
import { getHifzLevelResults } from "@/lib/exams/hifz-level-results";
import { HifzLevelResultsTable } from "@/components/exams/hifz-level-results-table";
import { rankOf } from "@/lib/ranking";
import { eq, and, inArray, asc } from "drizzle-orm";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trophy } from "lucide-react";

export async function ClassResultReport({
  examSessionId,
  classId,
}: {
  examSessionId: string;
  classId: string;
}) {
  const exam = await db.query.examSessions.findFirst({
    where: eq(examSessions.id, examSessionId),
  });

  const cls = await db.query.classes.findFirst({
    where: eq(classes.id, classId),
  });

  if (!exam || !cls) return <div>Invalid exam or class</div>;

  // Hifz: ranked by level (Sub-Junior / Junior / Senior) — rank in level across all Hifz
  // classes + rank in this class among the same level.
  if (exam.track === "hifz") {
    return <HifzLevelResultsTable data={await getHifzLevelResults(exam.id, classId)} allClasses={false} />;
  }

  // Subjects
  const subjects = await db.query.examSubjects.findMany({
    where: and(
      eq(examSubjects.examSessionId, examSessionId),
      eq(examSubjects.classId, classId)
    ),
    orderBy: [asc(examSubjects.displayOrder)],
  });

  if (subjects.length === 0) return <div>No subjects found for this class.</div>;

  // Students = everyone who has marks in this class's subjects (results are a historical view,
  // so students who are inactive now still appear) + students actively enrolled in the class,
  // exactly like the mark-entry screen. We deliberately do NOT filter enrollments by the exam's
  // academic year: enrollments carry their own (batch) year records that do not line up with
  // the exam's year, which made this table empty.
  const subjectIds = subjects.map(s => s.id);
  const marks: typeof examMarks.$inferSelect[] = await db.query.examMarks.findMany({
    where: inArray(examMarks.examSubjectId, subjectIds),
  });

  const classEnrollments = await db.query.enrollments.findMany({
    where: and(
      eq(enrollments.classId, classId),
      eq(enrollments.status, "active"),
      enrollmentStudentIsActive()
    ),
    with: { student: true },
  });

  const studentMap = new Map<string, typeof studentsTable.$inferSelect>();
  for (const e of classEnrollments) if (e.student) studentMap.set(e.student.id, e.student);
  const missingIds = [...new Set(marks.map(m => m.studentId))].filter(id => !studentMap.has(id));
  if (missingIds.length > 0) {
    const extra = await db.query.students.findMany({ where: inArray(studentsTable.id, missingIds) });
    for (const s of extra) studentMap.set(s.id, s);
  }
  const students = [...studentMap.values()];

  if (students.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
        No students or marks found for this class yet.
      </div>
    );
  }

  // Grade rules
  const gradeRules = await db.query.examGradeRules.findMany({
    where: eq(examGradeRules.examSessionId, examSessionId),
  });
  const sortedRules = [...gradeRules].sort((a, b) => Number(b.minPercentage) - Number(a.minPercentage));

  const getGrade = (percentage: number) => {
    for (const rule of sortedRules) {
      if (percentage >= Number(rule.minPercentage)) return rule;
    }
    return null;
  };

  // Calculate results
  const totalMaxMarks = subjects.reduce((sum, s) => sum + s.totalMarks, 0);

  const studentResults = students.map((student) => {
    let totalObtained = 0;
    let hasAbsent = false;
    let hasFailingSubject = false;

    const subjectMarks = subjects.map(sub => {
      const mark = marks.find(m => m.studentId === student.id && m.examSubjectId === sub.id);
      const obtained = mark && !mark.isAbsent && mark.marksObtained ? Number(mark.marksObtained) : 0;
      
      if (mark?.isAbsent) hasAbsent = true;
      else totalObtained += obtained;

      const isPassed = !mark?.isAbsent && obtained >= sub.passMarks;
      if (!isPassed) hasFailingSubject = true;

      return { subjectId: sub.id, obtained, isAbsent: mark?.isAbsent };
    });

    const percentage = totalMaxMarks > 0 ? (totalObtained / totalMaxMarks) * 100 : 0;
    const grade = getGrade(percentage);
    
    let resultStatus: "passed" | "failed" | "incomplete" = "passed";
    if (hasAbsent) resultStatus = "incomplete";
    else if (hasFailingSubject) resultStatus = "failed";

    return {
      student,
      subjectMarks,
      totalObtained,
      percentage,
      grade,
      resultStatus,
    };
  });

  // Highest total first. Ranks follow the same rule as the progress card: equal totals share a rank.
  studentResults.sort((a, b) => b.totalObtained - a.totalObtained);
  const allTotals = studentResults.map((r) => r.totalObtained);
  const ranked = studentResults.map((r) => ({ ...r, rank: rankOf(r.totalObtained, allTotals) }));

  return (
    <div className="rounded-md border bg-card overflow-x-auto">
      <Table className="w-full text-sm">
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="w-12 text-center">Rank</TableHead>
            <TableHead>Student</TableHead>
            {subjects.map(sub => (
              <TableHead key={sub.id} className="text-center">{sub.name}</TableHead>
            ))}
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">%</TableHead>
            <TableHead className="text-center">Grade</TableHead>
            <TableHead className="text-center">Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ranked.map((row) => (
            <TableRow key={row.student.id} className="hover:bg-muted/30">
              <TableCell className="text-center font-medium">
                {row.resultStatus === "passed" ? (
                  <span className="inline-flex items-center gap-1">
                    {row.rank <= 3 && <Trophy className={`w-4 h-4 ${row.rank === 1 ? "text-amber-400" : row.rank === 2 ? "text-slate-400" : "text-amber-700"}`} />}
                    {row.rank}
                  </span>
                ) : "-"}
              </TableCell>
              <TableCell className="font-medium whitespace-nowrap">
                {row.student.firstName} {row.student.lastName}
              </TableCell>
              {subjects.map(sub => {
                const sMark = row.subjectMarks.find(sm => sm.subjectId === sub.id);
                return (
                  <TableCell key={sub.id} className="text-center">
                    {sMark?.isAbsent ? "Abs" : sMark?.obtained ?? "-"}
                  </TableCell>
                );
              })}
              <TableCell className="text-right font-semibold">{row.totalObtained}</TableCell>
              <TableCell className="text-right">{row.percentage.toFixed(1)}%</TableCell>
              <TableCell className="text-center font-medium text-primary">{row.grade?.grade || "-"}</TableCell>
              <TableCell className="text-center">
                {row.resultStatus === "passed" && <Badge className="bg-green-600">Pass</Badge>}
                {row.resultStatus === "failed" && <Badge variant="destructive">Fail</Badge>}
                {row.resultStatus === "incomplete" && <Badge variant="outline">Inc</Badge>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
