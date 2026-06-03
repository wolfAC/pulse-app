"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { userRepo } from "@/repositories/userRepo";

const PUBLIC_PATHS = ["/login", "/onboarding"];

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const currentEmail = useCurrentEmail();
  const [hasUsers, setHasUsers] = useState(true);
  const [checkingUsers, setCheckingUsers] = useState(true);

  useEffect(() => {
    const checkUsers = async () => {
      try {
        const users = await userRepo.getAllUsers();
        setHasUsers(users.length > 0);
      } catch (error) {
        console.error("Error checking for users:", error);
      } finally {
        setCheckingUsers(false);
      }
    };
    checkUsers();
  }, []);

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (isPublic || checkingUsers) return;
    if (currentEmail) return;
    if (!hasUsers) {
      router.replace("/onboarding");
      return;
    }
    if (!currentEmail) {
      router.replace("/login");
      return;
    }
  }, [currentEmail, hasUsers, isPublic, router, pathname, checkingUsers]);

  if (!isPublic && (checkingUsers || !currentEmail)) {
    return null;
  }

  return <>{children}</>;
}
