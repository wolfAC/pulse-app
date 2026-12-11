"use client";

import { Suspense } from "react";

import { AssistantScreen } from "@/features/ai/components/assistant-screen";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";

export default function AssistantPage() {
  return (
    <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
      {/* useSearchParams needs a Suspense boundary for the static (Tauri) export. */}
      <Suspense fallback={null}>
        <AssistantScreen />
      </Suspense>
    </FeatureGate>
  );
}
