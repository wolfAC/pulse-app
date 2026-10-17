"use client";
import { Dashboard } from "@/features/dashboard/components/dashboard";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAuth } from "@/providers/AuthProvider";
import { useUser } from "@/lib/auth/useUsers";

export default function DashboardPage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const { isAuthenticated } = useAuth();
  const { user, isLoading: checkingOnboarding } = useUser(currentEmail);
  const onboardingCompleted = !!user;

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
    if (!checkingOnboarding && !onboardingCompleted) {
      router.replace("/onboarding");
      return;
    }
  }, [onboardingCompleted, isAuthenticated, router, checkingOnboarding]);

  if (!isAuthenticated || checkingOnboarding || !onboardingCompleted) {
    return null;
  }

  return (
    <div className="h-full overflow-hidden">
      <Dashboard />
    </div>
  );
}
