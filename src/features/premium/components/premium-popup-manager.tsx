"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { useAuth } from "@/providers/AuthProvider";

import { usePremium } from "../hooks/usePremium";
import { useIsPremiumModalRequested, useOpenPremiumModal } from "../hooks/usePremiumModal";
import { PremiumDialog } from "./premium-dialog";

const AUTO_OPEN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function PremiumPopupManagerInner() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { premiumStatus } = usePremium();
  const isRequested = useIsPremiumModalRequested();
  const openPremiumModal = useOpenPremiumModal();
  const { data: dismissedAt, isPending: prefsPending } = usePrefs((p) => p.premiumPopupDismissedAt);
  const updatePrefs = useUpdatePrefs();

  const [autoOpen, setAutoOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || prefsPending) return;
    // Existing paying customers should never see the upsell popup, regardless
    // of the dismissal timestamp.
    if (premiumStatus.isPremium) return;
    if (dismissedAt && Date.now() - dismissedAt < AUTO_OPEN_COOLDOWN_MS) return;
    setAutoOpen(true);
  }, [isAuthenticated, prefsPending, dismissedAt, premiumStatus.isPremium]);

  const handleClose = () => {
    updatePrefs.mutate({ premiumPopupDismissedAt: Date.now() });
    setAutoOpen(false);
    if (isRequested) router.back();
  };

  return (
    <PremiumDialog
      open={isRequested || autoOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        } else if (!isRequested) {
          openPremiumModal();
        }
      }}
      variant="plans"
    />
  );
}

export function PremiumPopupManager() {
  return (
    <Suspense fallback={null}>
      <PremiumPopupManagerInner />
    </Suspense>
  );
}
