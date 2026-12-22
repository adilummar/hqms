"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trophy } from "lucide-react";
import { HIFZ_LEVELS, HIFZ_LEVEL_LABEL, type HifzLevel } from "@/lib/hifz/level-rules";
import type { HifzResultsView } from "@/lib/exams/hifz-level-results";

type Filter = "all" | HifzLevel;

const LEVEL_ORDER: Record<string, number> = { sub_junior: 0, junior: 1, senior: 2 };

/**
 * Hifz results ranked by level. `allClasses` = the combined view (all Hifz classes compared
 * together, with a Class column); otherwise one class with its subject columns.
 */
export function HifzLevelResultsTable({ data, allClasses }: { data: HifzResultsView; allClasses: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");

  if (data.rows.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
        No marks entered for this exam yet.
      </div>
    );
  }

  const count = (l: Filter) => (l === "all" ? data.rows.length : data.rows.filter((r) => r.level === l).length);
  const rows = data.rows
    .filter((r) => filter === "all" || r.level === filter)
    .sort((a, b) =>
      (LEVEL_ORDER[a.level ?? ""] ?? 9) - (LEVEL_ORDER[b.level ?? ""] ?? 9) ||
      (a.levelRank ?? 1e9) - (b.levelRank ?? 1e9) ||
      a.name.localeCompare(b.name)
    );
  const unassigned = data.rows.filter((r) => !r.level).length;

  const rankCell = (rank: number | null, outOf: number | null, trophy: boolean) =>
    rank === null ? (
      "—"
    ) : (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        {trophy && rank <= 3 && (
          <Trophy className={`w-4 h-4 ${rank === 1 ? "text-amber-400" : rank === 2 ? "text-slate-400" : "text-amber-700"}`} />
        )}
        <span className="font-semibold">{rank}</span>
        {outOf !== null && <span className="text-xs text-muted-foreground">/ {outOf}</span>}
      </span>
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(["all", ...HIFZ_LEVELS] as Filter[]).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setFilter(l)}
            className={`h-8 rounded-md border px-3 text-sm font-medium transition-colors ${
              filter === l ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
            }`}
          >
            {l === "all" ? "All" : HIFZ_LEVEL_LABEL[l]} <span className="opacity-70">({count(l)})</span>
          </button>
        ))}
      </div>
      {unassigned > 0 && (
        <p className="text-xs text-amber-700">
          {unassigned} student{unassigned === 1 ? " has" : "s have"} no batch, so no level or rank. Set their batch on the student page.
        </p>
      )}

      <div className="rounded-md border bg-card overflow-x-auto">
        <Table className="w-full text-sm">
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="text-center whitespace-nowrap" title="Rank among students of the same level in all Hifz classes">
                Rank (Level)
              </TableHead>
              <TableHead className="text-center whitespace-nowrap" title="Rank among students of the same level in this class">
                Rank (Class)
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Level</TableHead>
              {allClasses && <TableHead>Class</TableHead>}
              {!allClasses && data.subjectNames.map((n) => (
                <TableHead key={n} className="text-center">{n}</TableHead>
              ))}
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">%</TableHead>
              <TableHead className="text-center">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.studentId} className="hover:bg-muted/30">
                <TableCell className="text-center">{rankCell(r.levelRank, r.levelOutOf, true)}</TableCell>
                <TableCell className="text-center">{rankCell(r.classRank, r.classOutOf, false)}</TableCell>
                <TableCell className="font-medium whitespace-nowrap">
                  {r.name}
                  {r.admissionNumber && <span className="ml-1 text-xs text-muted-foreground">#{r.admissionNumber}</span>}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {r.level ? <Badge variant="outline">{HIFZ_LEVEL_LABEL[r.level]}</Badge> : <span className="text-muted-foreground">—</span>}
                </TableCell>
                {allClasses && <TableCell>{r.className}</TableCell>}
                {!allClasses && data.subjectNames.map((n) => (
                  <TableCell key={n} className="text-center">{r.marks[n] ?? "-"}</TableCell>
                ))}
                <TableCell className="text-right font-semibold whitespace-nowrap">
                  {r.total}
                  {allClasses && <span className="text-xs font-normal text-muted-foreground"> / {r.max}</span>}
                </TableCell>
                <TableCell className="text-right">{r.percentage.toFixed(1)}%</TableCell>
                <TableCell className="text-center">
                  {r.passed ? <Badge className="bg-green-600">Pass</Badge> : <Badge variant="destructive">Fail</Badge>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Rank (Level) compares students of the same level across all Hifz classes, by percentage. Rank (Class) compares students of the same level within their class.
        Equal marks share a rank and the next student takes the next number (1, 1, 2).
      </p>
    </div>
  );
}
