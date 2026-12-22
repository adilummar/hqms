// Class teacher / mentor names printed on progress cards, entered by the admin per examination and
// class. They take priority over the class's assigned tutor. Stored in the settings table, one row
// per exam + class, so no schema change is needed and two admins never overwrite each other's classes.
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq, like } from "drizzle-orm";

const PREFIX = "card_teacher";
const cardTeacherKey = (examinationId: string, classId: string) => `${PREFIX}:${examinationId}:${classId}`;

/** classId → entered name, for one examination. */
export async function loadCardTeachers(examinationId: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(like(settings.key, cardTeacherKey(examinationId, "%")));
  return new Map(rows.map((r) => [r.key.split(":")[2], r.value]));
}

/** Saves one name; an empty name removes it, so the class's assigned tutor is printed again. */
export async function saveCardTeacher(examinationId: string, classId: string, name: string) {
  const key = cardTeacherKey(examinationId, classId);
  const value = name.trim();
  if (!value) {
    await db.delete(settings).where(eq(settings.key, key));
    return;
  }
  await db
    .insert(settings)
    .values({ key, value, description: "Class teacher printed on progress cards" })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}
