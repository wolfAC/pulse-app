"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { PremiumModal } from "./premium-modal";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store/index";
import { togglePremiumModal } from "@/store/slices/app";

export function PremiumPopupManager() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useAuth();
  const isPremiumModalOpen = useSelector((state: RootState) => state.app.premiumModalOpen);

  console.log(`[PremiumPopupManager] Render: isAuthenticated=${isAuthenticated}, isPremiumModalOpen=${isPremiumModalOpen}`);

  const [autoOpen, setAutoOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;

    const dismissedAt = localStorage.getItem("premiumPopupDismissedAt");
    if (dismissedAt) {
      const lastDismissed = new Date(dismissedAt).getTime();
      const now = new Date().getTime();
      const diff = now - lastDismissed;
      const twentyFourHours = 24 * 60 * 60 * 1000;

      if (diff < twentyFourHours) {
        return;
      }
    }

    setAutoOpen(true);
  }, [isAuthenticated]);

  const handleClose = () => {
    localStorage.setItem("premiumPopupDismissedAt", new Date().toISOString());
    dispatch(togglePremiumModal(false));
  };

  return (
    <PremiumModal
      open={isPremiumModalOpen || autoOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        } else if (!isPremiumModalOpen) {
          dispatch(togglePremiumModal(true));
        }
      }}
    />
  );
}
