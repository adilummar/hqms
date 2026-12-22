import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/auth";

const ROLE_REDIRECT: Record<string, string> = {
  super_admin: "/admin",
  admin: "/admin",
  tutor: "/tutor",
  parent: "/parent",
  student: "/student",
};

const MAIN_SITE = "https://hqms-five.vercel.app";
/** Ceremony address: inaugural.<domain>, or a Vercel name such as hqms-inaugural.vercel.app. */
const INAUGURAL_HOST = /^(inaugural\.|[\w-]+-inaugural\.vercel\.app)/;

export async function proxy(req: NextRequest) {
  // The ceremony address only shows the inaugural page; every other path opens the main site.
  if (INAUGURAL_HOST.test(req.headers.get("host") ?? "")) {
    const { pathname, search } = req.nextUrl;
    if (pathname === "/" || pathname === "/inaugural") {
      return NextResponse.rewrite(new URL("/inaugural", req.nextUrl));
    }
    return NextResponse.redirect(new URL(pathname + search, MAIN_SITE));
  }

  const session = await auth();
  const { nextUrl } = req;
  const isLoggedIn = !!session?.user;
  const role = session?.user?.role;

  const isDashboardRoute =
    nextUrl.pathname.startsWith("/admin") ||
    nextUrl.pathname.startsWith("/tutor") ||
    nextUrl.pathname.startsWith("/parent") ||
    nextUrl.pathname.startsWith("/student");

  // Redirect unauthenticated users trying to access dashboard
  if (isDashboardRoute && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", nextUrl));
  }

  // Redirect authenticated users away from login page
  if (nextUrl.pathname === "/login" && isLoggedIn && role) {
    const destination = ROLE_REDIRECT[role] ?? "/admin";
    return NextResponse.redirect(new URL(destination, nextUrl));
  }

  // Role-based access control for dashboard routes
  if (isDashboardRoute && isLoggedIn && role) {
    if (
      nextUrl.pathname.startsWith("/admin") &&
      !["admin", "super_admin"].includes(role)
    ) {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
    if (
      nextUrl.pathname.startsWith("/tutor") &&
      !["tutor", "admin", "super_admin"].includes(role)
    ) {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
    if (nextUrl.pathname.startsWith("/parent") && role !== "parent") {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
    if (nextUrl.pathname.startsWith("/student") && role !== "student") {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icons|manifest.json).*)",
  ],
};
