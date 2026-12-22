import { useId } from "react";
import { COLLEGE_NAME_AR, COLLEGE_NAME_AR_BOX as AR, COLLEGE_NAME_AR_PATH } from "@/lib/exams/college-name-ar";
import { cn } from "@/lib/utils";

/** Eight-pointed star (two overlapping squares), drawn so its points touch the next star's. */
const TILE = 96;
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = (TILE / 2) * (i % 2 ? Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8) : 1);
  const a = (i * Math.PI) / 8;
  return `${(TILE / 2 + r * Math.cos(a)).toFixed(2)},${(TILE / 2 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

export function StarPattern({ className }: { className?: string }) {
  const id = `stars-${useId().replace(/[^\w-]/g, "")}`;
  return (
    <svg aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}>
      <defs>
        <pattern id={id} width={TILE} height={TILE} patternUnits="userSpaceOnUse">
          <polygon points={STAR} fill="#ffffff" fillOpacity="0.03" stroke="#d9ab6a" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function ArabicName({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label={COLLEGE_NAME_AR}
      viewBox={`${AR.x} ${AR.y} ${AR.width} ${AR.height}`}
      className={className}
    >
      <path d={COLLEGE_NAME_AR_PATH} fill="#e3b877" />
    </svg>
  );
}
