"use client";

import { useEffect, useRef, useState } from "react";
import { ArabicName, StarPattern } from "@/components/brand/college-art";
import { MicLogo } from "@/components/ui/mic-logo";
import { cn } from "@/lib/utils";
import s from "./ribbon-ceremony.module.css";

type Phase = "ready" | "cutting" | "open";

const CUT_MS = 3000;
const FLECK_COLORS = ["#e3b877", "#f8e3b4", "#ffffff", "#4ade80", "#c98f3c"];

function Bow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 150" aria-hidden="true" className={cn("absolute w-28 -translate-x-1/2 sm:w-36", className)}>
      <path d="M74 62 L42 146 L60 136 L72 150 L88 70 Z" fill="#b67f2c" />
      <path d="M86 62 L118 146 L100 136 L88 150 L72 70 Z" fill="#c98f3c" />
      <path d="M80 56 C50 6 6 6 8 50 C10 92 52 88 80 56 Z" fill="#e3b05f" />
      <path d="M80 56 C110 6 154 6 152 50 C150 92 108 88 80 56 Z" fill="#edc47f" />
      <path d="M80 56 C56 32 28 28 28 50 C30 72 56 72 80 56 Z" fill="#a8741f" />
      <path d="M80 56 C104 32 132 28 132 50 C130 72 104 72 80 56 Z" fill="#b67f2c" />
      <rect x="65" y="40" width="30" height="32" rx="9" fill="#f8e3b4" />
    </svg>
  );
}

function Scissors() {
  return (
    <svg viewBox="0 0 120 220" aria-hidden="true" className={cn("h-[176px] w-auto overflow-visible drop-shadow-[0_10px_14px_rgb(0_0_0/0.4)]", s.scissors)}>
      <g className={s.bladeA}>
        <path d="M53 122 L58 4 Q68 40 68 122 Z" fill="#dfe6e2" />
        <path d="M54 116 L66 116 L46 160 L34 156 Z" fill="#f3f6f4" />
        <ellipse cx="32" cy="183" rx="20" ry="27" transform="rotate(14 32 183)" fill="none" stroke="#e3b877" strokeWidth="9" />
      </g>
      <g className={s.bladeB}>
        <path d="M67 122 L62 4 Q52 40 52 122 Z" fill="#ffffff" />
        <path d="M66 116 L54 116 L74 160 L86 156 Z" fill="#dfe6e2" />
        <ellipse cx="88" cy="183" rx="20" ry="27" transform="rotate(-14 88 183)" fill="none" stroke="#e3b877" strokeWidth="9" />
      </g>
      <circle cx="60" cy="116" r="6" fill="#12372a" />
    </svg>
  );
}

function Flecks() {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none fixed inset-0 z-40 overflow-hidden", s.flecks)}>
      {Array.from({ length: 90 }, (_, i) => (
        <span
          key={i}
          className={s.fleck}
          style={
            {
              left: `${(i * 61.8) % 100}%`,
              width: 6 + (i % 4) * 2,
              height: 10 + (i % 3) * 5,
              background: FLECK_COLORS[i % FLECK_COLORS.length],
              animationDuration: `${3.4 + ((i * 7) % 26) / 10}s`,
              animationDelay: `${((i * 13) % 18) / 10}s`,
              "--sway": `${((i * 37) % 160) - 80}px`,
              "--spin": `${540 + ((i * 53) % 720)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Covers the page with a ribbon. Cutting it lifts the stage away and shows `children`. */
export function RibbonCeremony({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase !== "cutting") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setPhase("open"), reduced ? 300 : CUT_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === "open") content.current?.focus({ preventScroll: true });
  }, [phase]);

  const cut = () => setPhase((p) => (p === "ready" ? "cutting" : p));

  return (
    <>
      {phase !== "open" && (
        <div
          className={cn(
            "fixed inset-0 z-50 grid grid-rows-[1fr_auto_1fr] overflow-hidden bg-[#0d2b20] text-white",
            s.stage,
            phase === "cutting" && s.cutting,
          )}
        >
          <StarPattern className="opacity-45 [mask-image:radial-gradient(ellipse_at_center,transparent_10%,black_90%)]" />

          <div className={cn("relative flex flex-col items-center justify-center px-6 pb-4 text-center", s.words)}>
            <MicLogo className="h-12 w-12 [@media(min-height:700px)]:h-16 [@media(min-height:700px)]:w-16" />
            <ArabicName className="mt-4 h-auto w-full max-w-[320px] sm:max-w-[460px]" />
            <h1 className="mt-4 text-balance text-[26px] font-bold leading-tight sm:text-4xl [@media(min-width:1024px)_and_(min-height:800px)]:text-5xl">
              Inauguration of MIC HQMS
            </h1>
            <p className="mt-2 text-[15px] text-white/80 sm:text-lg">
              The management software of MIC Thahfeezul Qur&apos;an College
            </p>
          </div>

          <div aria-hidden="true" onClick={cut} className="relative h-16 cursor-pointer sm:h-20">
            <div className={cn(s.half, s.left)}>
              <Bow className="left-[42%] top-1 sm:left-1/2 sm:-top-1" />
            </div>
            <div className={cn(s.half, s.right)}>
              <Bow className="left-[58%] top-1 sm:left-1/2 sm:-top-1" />
            </div>
          </div>

          <div className="relative flex flex-col items-center">
            <div aria-hidden="true" onClick={cut} className="cursor-pointer">
              <Scissors />
            </div>
            <button
              type="button"
              autoFocus
              disabled={phase === "cutting"}
              onClick={cut}
              className={cn(
                "mt-3 min-h-[52px] rounded-xl bg-[#e3b877] px-8 text-lg font-semibold text-[#12372a] transition-colors hover:bg-[#f0cd95] focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-white",
                s.words,
              )}
            >
              Cut the ribbon
            </button>
          </div>
        </div>
      )}

      {phase === "open" && <Flecks />}

      <div
        ref={content}
        tabIndex={-1}
        inert={phase !== "open"}
        className={cn("outline-none", phase !== "open" && "h-dvh overflow-hidden")}
      >
        {children}
      </div>
    </>
  );
}
