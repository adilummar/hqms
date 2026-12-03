// CSV export of one leave period's parent-recorded activities (opens in Excel).
// GET /admin/leave-tracker/export?period=<id>   (admin / super_admin only)
import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { getAllLeaveResponses, getLeaveActivities, getStudentsForLeaveTracker } from "@/lib/actions/leave-tracker";
import { resolveLeavePeriod } from "@/lib/leave-tracker/admin-view";

export const dynamic = "force-dynamic";

/** Quotes a CSV cell; text that Excel would run as a formula is prefixed with ' */
function cell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function shortDate(date: string) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });
  if (!["admin", "super_admin"].includes(session.user.role as string)) return new Response("Forbidden", { status: 403 });

  const requested = request.nextUrl.searchParams.get("period");
  const { period } = await resolveLeavePeriod(requested);
  if (!period || (requested && period.id !== requested)) return new Response("Leave period not found", { status: 404 });

  const [students, activities, responses] = await Promise.all([
    getStudentsForLeaveTracker(),
    getLeaveActivities(),
    getAllLeaveResponses(period.id),
  ]);

  // Same rules as the Leave Tracker screens: active activities, minus those suspended on a day
  const byKey = new Map(responses.map((r) => [`${r.studentId}|${r.dayNumber}|${r.activityId}`, r.completed]));
  const days = period.days.map((d) => ({ ...d, suspended: new Set(d.suspensions.map((s) => s.activityId)) }));

  const header = ["No.", "Admission No.", "Student Code", "Student", "Hifz Class", "Completed", "Possible", "Completion %"];
  for (const d of days) {
    for (const a of activities) header.push(`Day ${d.dayNumber} (${shortDate(d.date)}${d.label ? ` ${d.label}` : ""}) - ${a.name}`);
  }

  const lines = [header.map(cell).join(",")];
  students.forEach((s, i) => {
    let yes = 0;
    let possible = 0;
    const detail: string[] = [];
    for (const d of days) {
      for (const a of activities) {
        if (d.suspended.has(a.id)) { detail.push("Suspended"); continue; }
        possible++;
        const done = byKey.get(`${s.id}|${d.dayNumber}|${a.id}`);
        if (done) yes++;
        detail.push(done === undefined ? "" : done ? "Yes" : "No");
      }
    }
    const hifzClass = s.enrollments.find((e) => e.class?.track === "hifz")?.class?.name ?? "";
    lines.push(
      [
        i + 1,
        s.admissionNumber ?? "",
        s.studentCode,
        `${s.firstName} ${s.lastName ?? ""}`.trim(),
        hifzClass,
        yes,
        possible,
        possible ? Math.round((yes / possible) * 100) : 0,
        ...detail,
      ]
        .map(cell)
        .join(",")
    );
  });

  const fileName = `leave-tracker-${period.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "period"}.csv`;
  // BOM so Excel reads the file as UTF-8 (names in Malayalam / Arabic stay intact)
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName).replace(/%20/g, "-")}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
