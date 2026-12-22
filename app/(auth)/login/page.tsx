import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { LoginShell } from "@/components/auth/login-shell";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to MIC — Thahfeezul Qur'an College",
};

export default function LoginPage() {
  return (
    <LoginShell>
      <h1 className="text-[28px] font-bold leading-tight text-foreground lg:text-[32px]">Sign in</h1>
      <p className="mt-2 mb-8 text-[15px] text-muted-foreground">For staff, parents and students</p>
      <LoginForm />
      <p className="mt-6 text-sm text-muted-foreground">
        Forgot your password? Contact your administrator.
      </p>
    </LoginShell>
  );
}
