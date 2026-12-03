"use server";

import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { requireRole } from "@/lib/auth/helpers";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  BEST_STUDENT_SETTINGS_KEY,
  BEST_STUDENT_ENABLED_KEY,
  validateBestStudentScoring,
} from "@/lib/reports/best-student-scoring";

export async function saveBestStudentScoring(input: unknown) {
  await requireRole(["super_admin", "admin"]);

  const checked = validateBestStudentScoring(input);
  if (!checked.ok) return { success: false as const, error: checked.error };

  const value = JSON.stringify(checked.value);
  const updated = await db
    .update(settings)
    .set({ value, updatedAt: new Date() })
    .where(eq(settings.key, BEST_STUDENT_SETTINGS_KEY))
    .returning();

  if (updated.length === 0) {
    await db.insert(settings).values({
      key: BEST_STUDENT_SETTINGS_KEY,
      value,
      description: "Marks configuration for the Best Student ranking",
    });
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/settings/best-student");
  revalidatePath("/admin/reports/best-student");
  return { success: true as const };
}

export async function setBestStudentScoringEnabled(enabled: boolean) {
  await requireRole(["super_admin", "admin"]);
  if (typeof enabled !== "boolean") return { success: false as const, error: "Invalid value" };

  const value = String(enabled);
  const updated = await db
    .update(settings)
    .set({ value, updatedAt: new Date() })
    .where(eq(settings.key, BEST_STUDENT_ENABLED_KEY))
    .returning();

  if (updated.length === 0) {
    await db.insert(settings).values({
      key: BEST_STUDENT_ENABLED_KEY,
      value,
      description: "Turns Best Student marks and ranking on or off",
    });
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/settings/best-student");
  revalidatePath("/admin/reports/best-student");
  return { success: true as const, enabled };
}
