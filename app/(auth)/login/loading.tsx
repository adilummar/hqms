import { LoginShell } from "@/components/auth/login-shell";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoginLoading() {
  return (
    <LoginShell>
      <Skeleton className="h-9 w-32" />
      <Skeleton className="mt-2 mb-8 h-5 w-56" />
      <div className="space-y-5">
        <Skeleton className="h-[74px] w-full" />
        <Skeleton className="h-[74px] w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </LoginShell>
  );
}
