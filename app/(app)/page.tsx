"use client";
import { Dashboard } from "@/features/dashboard/components/dashboard";
import { RootState } from "@/store/index";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";

export default function DashboardPage() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const { isAuthenticated } = useAuth();
  const appLocked = useSelector((state: RootState) => state.app.appLocked);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (!currentEmail) {
        setCheckingOnboarding(false);
        return;
      }
      try {
        const user = await userRepo.getUser(currentEmail);
        setOnboardingCompleted(!!user);
      } catch (error) {
        console.error("Error checking onboarding status:", error);
        setOnboardingCompleted(false);
      } finally {
        setCheckingOnboarding(false);
      }
    };
    checkOnboarding();
  }, [currentEmail]);

  useEffect(() => {
    if (!isAuthenticated || appLocked) {
      router.replace("/login");
    }
    if (!checkingOnboarding && !onboardingCompleted) {
      router.replace("/onboarding");
      return;
    }
  }, [onboardingCompleted, isAuthenticated, appLocked, router, checkingOnboarding]);

  if (!isAuthenticated || appLocked || checkingOnboarding || !onboardingCompleted) {
    return null;
  }

  return (
    <div className="h-full overflow-hidden">
      <Dashboard />
    </div>
  );
}
