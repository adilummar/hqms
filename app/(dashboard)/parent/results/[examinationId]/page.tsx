import { requireParent, getParentStudentId } from "@/lib/auth/helpers";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ChevronLeft, FileText } from "lucide-react";
import Link from "next/link";
import { getPublishedResultsForStudent } from "@/lib/exams/parent-results";
import { HIFZ_LEVEL_LABEL } from "@/lib/hifz/level-rules";

const TRACK_LABEL = { school: "School", madrasa: "Madrasa", hifz: "Hifz" } as const;

export default async function ParentResultDetailPage({
  params,
}: {
  params: Promise<{ examinationId: string }>;
}) {
  await requireParent();
  // Always the logged-in parent's own child; the URL cannot select another student.
  const studentId = await getParentStudentId();
  const { examinationId } = await params;

  const result = await getPublishedResultsForStudent(examinationId, studentId);
  // Unknown exam, or nothing published for this student → indistinguishable 404.
  if (!result || result.tracks.length === 0) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/parent/results" className={buttonVariants({ variant: "outline", size: "icon" })}>
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <PageHeader title={result.examName} description="Published examination results" />
      </div>

      {result.tracks.map((t) => (
        <div key={t.track} className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-semibold">
              <FileText size={15} /> {TRACK_LABEL[t.track]}
            </span>
            {t.status && (
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  t.status === "PASS"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}
              >
                {t.status === "PASS" ? "PASSED" : "FAILED"}
              </span>
            )}
          </div>
          <dl className="px-5 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm border-b border-border bg-muted/10">
            <div>
              <dt className="text-xs text-muted-foreground">Class</dt>
              <dd className="font-medium">{t.className || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t.track === "hifz" ? "Mentor" : "Class teacher"}</dt>
              <dd className="font-medium">{t.teacher ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                {t.track === "hifz" && t.level ? `Rank in ${HIFZ_LEVEL_LABEL[t.level]}` : "Rank in class"}
              </dt>
              <dd className="font-medium">
                {t.rank ? (
                  <>
                    {t.rank}
                    {t.rankOutOf ? <span className="text-muted-foreground font-normal"> of {t.rankOutOf}</span> : null}
                  </>
                ) : (
                  "—"
                )}
                {t.track === "hifz" && t.level && t.classRank ? (
                  <div className="text-xs font-normal text-muted-foreground">
                    {t.classRank}{t.classRankOutOf ? ` of ${t.classRankOutOf}` : ""} in class {t.className}
                  </div>
                ) : null}
              </dd>
            </div>
          </dl>
          {t.subjects.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[420px]">
                <thead>
                  <tr className="bg-muted/30 border-b border-border text-xs text-muted-foreground">
                    <th className="text-left px-5 py-2">Subject</th>
                    <th className="text-right px-5 py-2">Max</th>
                    <th className="text-right px-5 py-2">Marks</th>
                    <th className="text-right px-5 py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {t.subjects.map((s) => (
                    <tr key={s.name}>
                      <td className="px-5 py-2">{s.name}</td>
                      <td className="px-5 py-2 text-right">{s.maxMark}</td>
                      <td className="px-5 py-2 text-right font-medium">{s.scored ?? "—"}</td>
                      <td className="px-5 py-2 text-right">
                        {s.scored === null ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <span className={`text-xs font-semibold ${s.passed ? "text-emerald-700" : "text-red-700"}`}>
                            {s.passed ? "Pass" : "Fail"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-muted/20 font-semibold">
                    <td className="px-5 py-2">Total</td>
                    <td className="px-5 py-2 text-right">{t.totalMax}</td>
                    <td className="px-5 py-2 text-right">{t.totalScored}</td>
                    <td className="px-5 py-2" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {t.hifz && (
            <div className="px-5 py-3 text-sm grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-border">
              <div>Juz memorized: <b>{t.hifz.memorizedJuz ?? "—"}</b></div>
              <div>Juz to be obtained: <b>{t.hifz.toBeObtained ?? "—"}</b></div>
              <div>Remarks: <b>{t.hifz.remarks ?? "—"}</b></div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
