import { requireAdmin } from "@/lib/auth/helpers";
import { getBestReportClasses } from "@/lib/reports/best-scope";
import { PageHeader } from "@/components/layout/page-header";
import { getAllStudentsRawMetrics } from "@/lib/actions/reports-best";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import {
  BEST_STUDENT_SETTINGS_KEY,
  BEST_STUDENT_ENABLED_KEY,
  isBestStudentScoringEnabled,
  parseBestStudentScoring,
  computeBestStudentMarks,
} from "@/lib/reports/best-student-scoring";

interface Props {
  searchParams: Promise<{ classId?: string; period?: string; date?: string }>;
}

export default async function BestStudentReportPage({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;

  // Class filter lists only HA / HB / HC (the report itself also enforces this server-side)
  const allClasses = await getBestReportClasses();

  const classId = params.classId ?? null;
  const period = params.period || "monthly";
  const dateStr = params.date || new Date().toISOString().split("T")[0];

  let startDate = new Date();
  let endDate = new Date();
  const refDate = new Date(dateStr);

  if (period === "weekly") {
    const day = refDate.getDay();
    startDate = new Date(refDate);
    startDate.setDate(refDate.getDate() - day);
    endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
  } else if (period === "monthly") {
    startDate = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    endDate = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
  } else if (period === "yearly") {
    startDate = new Date(refDate.getFullYear(), 0, 1);
    endDate = new Date(refDate.getFullYear(), 11, 31);
  }

  const [rawRows, scoringRow, enabledRow] = await Promise.all([
    getAllStudentsRawMetrics(classId, startDate, endDate),
    db.query.settings.findFirst({ where: eq(settings.key, BEST_STUDENT_SETTINGS_KEY) }),
    db.query.settings.findFirst({ where: eq(settings.key, BEST_STUDENT_ENABLED_KEY) }),
  ]);
  const savedScoring = parseBestStudentScoring(scoringRow?.value);
  const scoringTurnedOff = !!savedScoring && !isBestStudentScoringEnabled(enabledRow?.value);
  const scoring = scoringTurnedOff ? null : savedScoring;

  // With a saved marks configuration: score every student, sort by total, assign
  // competition ranks (equal totals share a rank). Without one: raw metrics only.
  const scored = rawRows.map((row) => ({
    ...row,
    marks: scoring ? computeBestStudentMarks(row, scoring) : null,
  }));
  if (scoring) scored.sort((a, b) => b.marks!.total - a.marks!.total);
  const rows = scored.map((row, idx) => {
    if (!row.marks) return { ...row, rank: null as number | null };
    const firstEqual = scored.findIndex(
      (r) => Math.abs(r.marks!.total - row.marks!.total) < 1e-9
    );
    return { ...row, rank: (firstEqual === -1 ? idx : firstEqual) + 1 };
  });

  return (
    <div>
      <PageHeader
        title={scoring ? "Best Student" : "Best Student — Raw Metrics"}
        description={
          scoring
            ? "Students ranked by total marks"
            : scoringTurnedOff
            ? "Marks and ranking are turned off"
            : "Marks not configured yet"
        }
        breadcrumbs={[
          { label: "Admin" },
          { label: "Reports", href: "/admin/reports" },
          { label: "Best Student" },
        ]}
      />

      {scoring ? (
        <div className="border border-border bg-card rounded-lg px-5 py-4 mb-6 text-sm flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">
            Marks: <span className="font-jetbrains">{scoring.perJuz}</span>/Juz ·{" "}
            <span className="font-jetbrains">{scoring.perAttendancePercent}</span>/attendance % ·{" "}
            <span className="font-jetbrains">+{scoring.perBlueStar}</span>/blue ★ ·{" "}
            <span className="font-jetbrains">−{scoring.perBlackStar}</span>/black ★ ·{" "}
            <span className="font-jetbrains">−{scoring.perSchoolLeave}</span>/school leave ·{" "}
            <span className="font-jetbrains">+{scoring.perHolidayCompleted}</span>/holiday day
          </p>
          <Link href="/admin/settings/best-student" className="text-xs underline">
            Edit marks
          </Link>
        </div>
      ) : scoringTurnedOff ? (
        <div className="border border-border bg-muted/40 rounded-lg px-5 py-4 mb-6 text-sm flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">
            Best Student marks are <strong>turned off</strong>. Raw metrics are shown without a score or rank.
          </p>
          <Link href="/admin/settings/best-student" className="text-xs underline">
            Turn on
          </Link>
        </div>
      ) : (
        <div className="border border-amber-300 bg-amber-50 text-amber-800 rounded-lg px-5 py-4 mb-6 text-sm">
          <p className="font-semibold">⚠ Best Student marks are not configured</p>
          <p className="mt-1 text-amber-700">
            Best Student is based on <strong>Leave</strong>, <strong>Stars</strong> and <strong>Study</strong>.
            Raw metrics are shown as-is; no score or rank is calculated until marks are set.{" "}
            <Link href="/admin/settings/best-student" className="underline font-medium">
              Configure marks
            </Link>
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-5 mb-6">
        <form className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Class (optional)</label>
            <select name="classId" defaultValue={classId ?? ""} className="h-9 px-3 text-sm border border-border rounded-sm bg-background">
              <option value="">All Classes</option>
              {allClasses.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Period</label>
            <select name="period" defaultValue={period} className="h-9 px-3 text-sm border border-border rounded-sm bg-background">
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Reference Date</label>
            <input type="date" name="date" defaultValue={dateStr} className="h-9 px-3 text-sm border border-border rounded-sm bg-background" />
          </div>
          <button type="submit" className="h-9 px-4 bg-foreground text-background text-sm font-medium rounded-sm">
            View Report
          </button>
        </form>
      </div>

      {/* Raw Metrics Table */}
      {rows.length === 0 ? (
        <div className="text-center p-12 text-muted-foreground border border-dashed rounded-lg">
          No active students found for the selected filters.
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">#</th>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium text-right">Study (Juz)</th>
                  <th className="px-4 py-3 font-medium text-right">Att. %</th>
                  <th className="px-4 py-3 font-medium text-right">School Leaves</th>
                  <th className="px-4 py-3 font-medium text-right">Holiday Leaves</th>
                  <th className="px-4 py-3 font-medium text-center text-blue-600">Blue ★</th>
                  <th className="px-4 py-3 font-medium text-center text-gray-600">Black ★</th>
                  {scoring && <th className="px-4 py-3 font-medium text-right">Total Marks</th>}
                  <th className="px-4 py-3 font-medium text-center text-muted-foreground">Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row, idx) => (
                  <tr key={row.studentId} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 text-muted-foreground font-jetbrains text-xs">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{row.firstName} {row.lastName ?? ""}</p>
                      <p className="text-xs text-muted-foreground font-jetbrains">{row.studentCode}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.className}</td>
                    <td className="px-4 py-3 text-right font-jetbrains">{row.study.juzEquivalent.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-jetbrains">{row.attendance.attendancePercentage.toFixed(1)}%</td>
                    <td className="px-4 py-3 text-right font-jetbrains">{row.leave.schoolLeaveDays}</td>
                    <td className="px-4 py-3 text-right font-jetbrains">{row.leave.holidayTrackerCompleted}</td>
                    <td className="px-4 py-3 text-center font-jetbrains text-blue-700 font-semibold">{row.stars.blue}</td>
                    <td className="px-4 py-3 text-center font-jetbrains text-gray-700 font-semibold">{row.stars.black}</td>
                    {row.marks && (
                      <td
                        className="px-4 py-3 text-right font-jetbrains font-semibold"
                        title={`Study ${row.marks.study.toFixed(1)} · Attendance ${row.marks.attendance.toFixed(1)} · Stars ${row.marks.stars.toFixed(1)} · Leave ${row.marks.leave.toFixed(1)}`}
                      >
                        {row.marks.total.toFixed(1)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-center">
                      {row.rank ? (
                        <span
                          className={`inline-block min-w-7 px-2 py-0.5 rounded-sm text-xs font-semibold font-jetbrains ${
                            row.rank === 1
                              ? "bg-amber-100 text-amber-800 border border-amber-300"
                              : row.rank <= 3
                              ? "bg-muted text-foreground border border-border"
                              : "text-muted-foreground"
                          }`}
                        >
                          {row.rank === 1 ? "🏆 1" : row.rank}
                        </span>
                      ) : (
                        <Link href="/admin/settings/best-student" className="text-xs text-muted-foreground italic underline">
                          {scoringTurnedOff ? "Off" : "Not configured"}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-border bg-muted/20 text-xs text-muted-foreground">
            {scoring
              ? "Total marks use the values set in Settings → Best Student Marks (hover a total for its breakdown). "
              : "Blue ★ and Black ★ are strictly independent — no net score is calculated. "}
            Attendance % = Present Sessions ÷ (Present + Absent Sessions) × 100. Unmarked sessions are excluded.
          </div>
        </div>
      )}
    </div>
  );
}
