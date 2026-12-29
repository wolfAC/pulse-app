"use client";

import { Suspense } from "react";

import { AssistantLoading, AssistantLocked } from "@/features/ai/components/assistant-locked";
import { AssistantScreen } from "@/features/ai/components/assistant-screen";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { PREMIUM_FEATURES } from "@/lib/premium";

export default function AssistantPage() {
  const { hasFeature, isLoading } = usePremium();
  if (isLoading) return <AssistantLoading />;
  if (!hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS)) return <AssistantLocked />;
  return (
    // useSearchParams needs a Suspense boundary for the static (Tauri) export.
    <Suspense fallback={<AssistantLoading />}>
      <AssistantScreen />
    </Suspense>
  );
}
