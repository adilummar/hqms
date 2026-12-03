"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Overview", href: "/admin/leave-tracker/overview", keepPeriod: true },
  { label: "Students", href: "/admin/leave-tracker/students", keepPeriod: true },
  { label: "Analysis", href: "/admin/leave-tracker/analysis", keepPeriod: true },
  { label: "Toppers", href: "/admin/leave-tracker/toppers", keepPeriod: true },
  { label: "Settings", href: "/admin/leave-tracker/settings", keepPeriod: false },
];

/** Tab bar that keeps the chosen leave period (?period=) when switching tabs. */
export function LeaveTrackerTabs() {
  const pathname = usePathname();
  const period = useSearchParams().get("period");

  return (
    <nav className="flex gap-0 overflow-x-auto scrollbar-hide">
      {TABS.map((tab) => {
        const href = tab.keepPeriod && period ? `${tab.href}?period=${encodeURIComponent(period)}` : tab.href;
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={href}
            className={cn(
              "leave-tracker-tab px-4 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap",
              active
                ? "text-foreground border-foreground"
                : "text-muted-foreground border-transparent hover:text-foreground hover:border-foreground/30"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
