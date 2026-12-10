"use server";

import { db } from "@/lib/db";
import { settings, batches, students } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/helpers";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { HIFZ_LEVELS_KEY, parseLevelConfig, type HifzLevelConfig } from "@/lib/hifz/level-rules";
import { loadLevelConfig } from "@/lib/hifz/levels";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function saveConfig(config: HifzLevelConfig) {
  const value = JSON.stringify(parseLevelConfig(config));
  const updated = await db
    .update(settings)
    .set({ value, updatedAt: new Date() })
    .where(eq(settings.key, HIFZ_LEVELS_KEY))
    .returning();
  if (updated.length === 0) {
    await db.insert(settings).values({
      key: HIFZ_LEVELS_KEY,
      value,
      description: "Hifz levels: which batch is Sub-Junior (by date) and per-student ranking batch",
    });
  }
  revalidatePath("/admin/settings");
  revalidatePath("/admin/settings/hifz-levels");
  revalidatePath("/admin/exams", "layout");
  revalidatePath("/tutor/exams", "layout");
  revalidatePath("/parent/results", "layout");
}

async function batchExists(n: number) {
  const [b] = await db.select({ id: batches.id }).from(batches).where(eq(batches.batchNumber, n));
  return !!b;
}

/** Set which batch is Sub-Junior from a date on (one per date; same date replaces). */
export async function saveSubJuniorBatch(input: { batchNumber: number; from: string }) {
  await requireRole(["super_admin", "admin"]);
  const n = Number(input?.batchNumber);
  const from = String(input?.from ?? "");
  if (!Number.isInteger(n) || n <= 0 || !(await batchExists(n))) return { success: false as const, error: "Choose a valid batch" };
  if (!DATE_RE.test(from)) return { success: false as const, error: "Choose a valid date" };

  const config = await loadLevelConfig();
  config.periods = [...config.periods.filter((p) => p.from !== from), { from, subJuniorBatch: n }];
  await saveConfig(config);
  return { success: true as const };
}

export async function removeSubJuniorPeriod(from: string) {
  await requireRole(["super_admin", "admin"]);
  const config = await loadLevelConfig();
  config.periods = config.periods.filter((p) => p.from !== from);
  await saveConfig(config);
  return { success: true as const };
}

/** Rank one student with another batch (null = back to their own batch). */
export async function setStudentRankingBatch(input: { studentId: string; batchNumber: number | null }) {
  await requireRole(["super_admin", "admin"]);
  const studentId = String(input?.studentId ?? "");
  const [st] = await db.select({ id: students.id }).from(students).where(eq(students.id, studentId));
  if (!st) return { success: false as const, error: "Student not found" };

  const config = await loadLevelConfig();
  if (input.batchNumber === null) {
    delete config.overrides[studentId];
  } else {
    const n = Number(input.batchNumber);
    if (!Number.isInteger(n) || n <= 0 || !(await batchExists(n))) return { success: false as const, error: "Choose a valid batch" };
    config.overrides[studentId] = n;
  }
  await saveConfig(config);
  return { success: true as const };
}
