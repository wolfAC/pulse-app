"use client";

import { Crown, Sparkles } from "lucide-react";

import { PlateScreen } from "@/components/layout/plate-screen";
import { LogoLoader } from "@/components/ui/logo-loader";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTitle } from "@/features/settings/components/page-title";
import { useOpenPremiumModal } from "@/features/premium/hooks/usePremiumModal";

/** The Assistant page without Premium. */
export function AssistantLocked() {
  const openPremium = useOpenPremiumModal();
  return (
    <PlateScreen single heading="Chat">
      <PageTitle sub="Your data stays on this device" />
      <section aria-label="Unlock the assistant" data-cy="premium-gate">
        <EmptyState
          icon={Sparkles}
          title="Ask about your own data"
          description="Get answers about your money, health and performance, and add things by chat."
          secondary={
            <Button size="lg" className="w-full max-w-80" icon={<Crown aria-hidden="true" />} data-cy="premium-gate-upgrade" onClick={openPremium}>
              Upgrade to Premium
            </Button>
          }
        />
      </section>
    </PlateScreen>
  );
}

/** The same page while the plan or the chat loads. */
export function AssistantLoading() {
  return (
    <PlateScreen single heading="Chat">
      <div className="grid min-h-80 place-items-center">
        <LogoLoader />
      </div>
    </PlateScreen>
  );
}
