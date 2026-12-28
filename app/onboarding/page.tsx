"use client";

import { useRouter } from "next/navigation";
import { OnboardingFlow } from "@/features/onboarding/components/onboarding-flow";

export default function OnboardingPage() {
  const router = useRouter();

  const handleComplete = () => {
    router.replace("/");
  };

  return (
    <main>
      <OnboardingFlow onComplete={handleComplete} />
    </main>
  );
}
