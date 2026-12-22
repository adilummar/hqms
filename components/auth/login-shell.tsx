import localFont from "next/font/local";
import { MicLogo } from "@/components/ui/mic-logo";
import { COLLEGE_NAME_AR, COLLEGE_NAME_AR_BOX as AR, COLLEGE_NAME_AR_PATH } from "@/lib/exams/college-name-ar";
import { cn } from "@/lib/utils";

const naskh = localFont({ src: "../../lib/fonts/NotoNaskhArabic-Regular.ttf", display: "swap" });

/** Eight-pointed star (two overlapping squares), drawn so its points touch the next star's. */
const TILE = 96;
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = (TILE / 2) * (i % 2 ? Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8) : 1);
  const a = (i * Math.PI) / 8;
  return `${(TILE / 2 + r * Math.cos(a)).toFixed(2)},${(TILE / 2 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

function StarPattern({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}>
      <defs>
        <pattern id="login-stars" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
          <polygon points={STAR} fill="#ffffff" fillOpacity="0.03" stroke="#d9ab6a" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#login-stars)" />
    </svg>
  );
}

function ArabicName({ className }: { className?: string }) {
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

/** Brand panel beside the sign-in form; a header band above it on phones and tablets. */
export function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white lg:flex-row">
      <header className="relative overflow-hidden bg-[#12372a] px-6 pt-10 pb-16 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[54%] lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <StarPattern className="opacity-35 [mask-image:linear-gradient(to_bottom_left,black,transparent_75%)] lg:opacity-50 lg:[mask-image:linear-gradient(to_bottom_left,black,transparent_65%)]" />

        <div className="relative flex flex-col items-center gap-4 text-center lg:flex-row lg:gap-5 lg:text-left">
          <MicLogo className="h-14 w-14 shrink-0 lg:h-16 lg:w-16" />
          <div className="w-full max-w-[300px] lg:max-w-[360px]">
            <ArabicName className="h-auto w-full" />
            <p className="mt-2 text-[15px] font-semibold leading-snug lg:text-[17px]">
              MIC Thahfeezul Qur&apos;an College
            </p>
          </div>
        </div>

        <figure className="relative hidden max-w-[600px] lg:block">
          <blockquote>
            <p
              lang="ar"
              dir="rtl"
              className={cn(naskh.className, "text-left text-[40px] leading-[1.9] text-[#fbf4e6] xl:text-[50px]")}
            >
              خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ
            </p>
            <p className="mt-4 max-w-[440px] text-lg leading-relaxed text-white/85">
              The best among you are those who learn the Qur&apos;an and teach it.
            </p>
          </blockquote>
          <figcaption className="mt-3 text-sm text-[#e3b877]">Sahih al-Bukhari 5027</figcaption>
        </figure>

        <p className="relative hidden text-sm text-white/70 lg:block">Udma West, Kasaragod, Kerala</p>
      </header>

      <main className="relative -mt-8 flex flex-1 justify-center rounded-t-[28px] bg-white px-6 pt-10 pb-10 lg:mt-0 lg:items-center lg:rounded-none lg:p-12">
        <div className="w-full max-w-[380px]">{children}</div>
      </main>
    </div>
  );
}
