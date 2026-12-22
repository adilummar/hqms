import type { Metadata } from "next";
import {
  Archive, ArrowRight, BarChart3, Bell, BookOpen, Briefcase, CalendarCheck, CalendarCheck2, ClipboardList,
  FileText, IdCard, ListChecks, Settings, Star, Users, UsersRound, type LucideIcon,
} from "lucide-react";
import { ArabicName, StarPattern } from "@/components/brand/college-art";
import { RibbonCeremony } from "@/components/inaugural/ribbon-ceremony";
import { MicLogo } from "@/components/ui/mic-logo";

export const metadata: Metadata = {
  title: "Inauguration",
  description: "Inauguration of MIC HQMS, the management software of MIC Thahfeezul Qur'an College.",
};

const MODULES: { group: string; intro: string; items: { name: string; text: string; icon: LucideIcon }[] }[] = [
  {
    group: "Learning",
    intro: "From the daily lesson to the final result.",
    items: [
      { name: "Hifz Progress", icon: BookOpen, text: "The daily Hifz log for every student, with Sabaq pages, completed Juz and monthly targets." },
      { name: "Examinations", icon: FileText, text: "One examination covers School, Madrasa and Hifz, with subjects, grades, hall tickets and ranked results." },
      { name: "Bulk Mark Entry", icon: ListChecks, text: "Enter one subject's marks for a whole class on a single screen." },
      { name: "Progress Cards", icon: IdCard, text: "Printed report cards with Hifz, Madrasa and School results together, for one student or a full class." },
      { name: "Stars", icon: Star, text: "Blue and black stars from teachers for behaviour and performance." },
    ],
  },
  {
    group: "Daily life",
    intro: "Who is present, who is on leave, and what was decided.",
    items: [
      { name: "Attendance", icon: CalendarCheck, text: "Student attendance by date and class, and forenoon and afternoon attendance for Hifz tutors." },
      { name: "Leave Tracker", icon: CalendarCheck2, text: "Parents record their child's daily activities during holidays, and the college sees progress and toppers." },
      { name: "Parent Meetings", icon: UsersRound, text: "Schedule parent-teacher meetings and mark which parents attended." },
      { name: "Staff Meetings", icon: Briefcase, text: "Schedule staff meetings and keep their minutes and decisions." },
      { name: "Notifications", icon: Bell, text: "Updates for parents and students inside their own accounts." },
    ],
  },
  {
    group: "Administration",
    intro: "The records behind the college.",
    items: [
      { name: "Admissions", icon: ClipboardList, text: "Online application form, review, approval and class allocation." },
      { name: "Students", icon: Users, text: "A full profile for every student, with bulk import and a printable admission form." },
      { name: "Stock Registration", icon: Archive, text: "Stock, supplies and equipment across the institution, with low stock alerts." },
      { name: "Reports", icon: BarChart3, text: "Attendance, class performance, best student, best class and parent participation." },
      { name: "Settings", icon: Settings, text: "Academic years, classes, promotion, Hifz levels, targets, user accounts and an activity log." },
    ],
  },
];

const PEOPLE = [
  { who: "Administrators", what: "Run the whole college: admissions, students, examinations, meetings, stock and reports." },
  { who: "Tutors", what: "Record the daily Hifz log, attendance, stars and marks for their own classes." },
  { who: "School and Madrasa admins", what: "Enter and manage the marks of their own section." },
  { who: "Parents", what: "Follow their child's Hifz, attendance, stars and results, and fill in the leave tracker." },
  { who: "Students", what: "See their own results, stars and notifications." },
];

/** A plain link: on the inaugural subdomain the proxy sends /login to the main site. */
function OpenSoftware({ className }: { className: string }) {
  return (
    <a href="/login" className={`inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-7 text-[17px] font-semibold transition-colors ${className}`}>
      Open the software
      <ArrowRight size={20} aria-hidden="true" />
    </a>
  );
}

export default function InauguralPage() {
  return (
    <RibbonCeremony>
      <header className="relative overflow-hidden bg-[#12372a] text-white">
        <StarPattern className="opacity-50 [mask-image:linear-gradient(to_bottom_left,black,transparent_65%)]" />
        <div className="relative mx-auto max-w-6xl px-6 pt-10 pb-20 lg:pt-14 lg:pb-28">
          <div className="flex items-center gap-4">
            <MicLogo className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
            <div className="w-full max-w-[250px] sm:max-w-[320px]">
              <ArabicName className="h-auto w-full" />
              <p className="mt-1.5 text-sm font-semibold sm:text-base">MIC Thahfeezul Qur&apos;an College</p>
            </div>
          </div>
          <h1 className="mt-16 max-w-3xl text-balance text-4xl font-bold leading-[1.12] sm:text-5xl lg:mt-24 lg:text-6xl">
            The whole college, in one place.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/85">
            MIC HQMS brings Hifz, Madrasa and School together. Teachers record each day&apos;s work once, and the
            college, parents and students see it from their own accounts, on a phone or a computer.
          </p>
          <OpenSoftware className="mt-9 bg-[#e3b877] text-[#12372a] hover:bg-[#f0cd95]" />
        </div>
      </header>

      <main>
        <section aria-labelledby="modules" className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <h2 id="modules" className="text-3xl font-bold text-foreground lg:text-4xl">
            Every module in the system
          </h2>
          {MODULES.map((m) => (
            <div key={m.group} className="mt-12 grid gap-8 border-t border-[#d5ded8] pt-8 lg:grid-cols-[260px_1fr] lg:gap-12">
              <div>
                <h3 className="text-2xl font-bold text-[#2f6f48]">{m.group}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{m.intro}</p>
              </div>
              <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
                {m.items.map(({ name, text, icon: Icon }) => (
                  <li key={name} className="flex gap-4">
                    <Icon size={24} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-[#a8741f]" />
                    <div>
                      <h4 className="text-lg font-semibold text-foreground">{name}</h4>
                      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="people" className="bg-[#eef4f0]">
          <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
            <h2 id="people" className="text-3xl font-bold text-foreground lg:text-4xl">Who uses it</h2>
            <p className="mt-3 max-w-xl text-[17px] text-[#4a5a50]">
              Each person signs in to their own account and sees only what belongs to them.
            </p>
            <dl className="mt-10 divide-y divide-[#cddbd2] border-y border-[#cddbd2]">
              {PEOPLE.map((p) => (
                <div key={p.who} className="grid gap-1 py-5 sm:grid-cols-[280px_1fr] sm:gap-8">
                  <dt className="text-lg font-semibold text-[#12372a]">{p.who}</dt>
                  <dd className="text-[16px] leading-relaxed text-[#4a5a50]">{p.what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="relative overflow-hidden bg-[#12372a] text-white">
        <StarPattern className="opacity-40 [mask-image:linear-gradient(to_top_right,black,transparent_60%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 py-16 text-center lg:py-20">
          <h2 className="text-3xl font-bold lg:text-4xl">MIC HQMS is open</h2>
          <OpenSoftware className="mt-7 bg-[#e3b877] text-[#12372a] hover:bg-[#f0cd95]" />
          <p className="mt-10 text-sm text-white/75">
            MIC Thahfeezul Qur&apos;an College, Udma West, Kasaragod, Kerala
          </p>
        </div>
      </footer>
    </RibbonCeremony>
  );
}
