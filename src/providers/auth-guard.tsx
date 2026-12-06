"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAuthUser } from "@/lib/auth/useAuthUser";
import { useUsers } from "@/lib/auth/useUsers";

const PUBLIC_PATHS = ["/welcome", "/login", "/onboarding"];

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const currentEmail = useCurrentEmail();
  const { isPending: authPending } = useAuthUser();
  const { users, isLoading: checkingUsers, error: usersError } = useUsers();
  // If the lookup fails, assume accounts exist so we route to /login rather than /onboarding.
  const hasUsers = !!usersError || users.length > 0;

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (isPublic || checkingUsers || authPending) return;
    if (currentEmail) return;
    if (!hasUsers) {
      // Fresh device: start at the Login / Register choice.
      router.replace("/welcome");
      return;
    }
    if (!currentEmail) {
      router.replace("/login");
      return;
    }
  }, [currentEmail, hasUsers, isPublic, router, pathname, checkingUsers, authPending]);

  if (!isPublic && (checkingUsers || authPending || !currentEmail)) {
    return null;
  }

  return <>{children}</>;
}
