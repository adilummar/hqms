// Which leave period the admin Leave Tracker tabs (and the export) show.
// Plain server module (not a Server Action file): callers must check the admin role first.
import { db } from "@/lib/db";
import { leavePeriods, leavePeriodDays } from "@/lib/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { getActiveLeavePeriod } from "@/lib/actions/leave-tracker";

export interface LeavePeriodOption {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

/**
 * Resolves the period to show: the requested one if it exists, else the active one,
 * else the most recently created one. Also returns every period for the picker.
 */
export async function resolveLeavePeriod(requested?: string | null) {
  // getActiveLeavePeriod also switches off an expired active period
  const active = await getActiveLeavePeriod();
  const rows = await db.query.leavePeriods.findMany({
    orderBy: [desc(leavePeriods.startDate), desc(leavePeriods.createdAt)],
    columns: { id: true, name: true, startDate: true, endDate: true },
  });
  const periods: LeavePeriodOption[] = rows.map((p) => ({ ...p, isActive: p.id === active?.id }));

  const id =
    (requested && periods.some((p) => p.id === requested) ? requested : null) ?? active?.id ?? periods[0]?.id ?? null;
  if (!id) return { period: undefined, periods };

  const period =
    id === active?.id
      ? active
      : await db.query.leavePeriods.findFirst({
          where: eq(leavePeriods.id, id),
          with: {
            days: {
              orderBy: asc(leavePeriodDays.dayNumber),
              with: { suspensions: { with: { activity: true } } },
            },
          },
        });
  return { period, periods };
}
