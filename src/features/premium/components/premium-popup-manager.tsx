"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { PremiumDialog } from "./premium-dialog";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store/index";
import {
  setPremiumPopupDismissedAt,
  togglePremiumModal,
} from "@/store/slices/app";

export function PremiumPopupManager() {
  const dispatch = useDispatch();
  const { isAuthenticated } = useAuth();
  const isPremiumModalOpen = useSelector(
    (state: RootState) => state.app.premiumModalOpen,
  );
  const premiumPopupDismissedAt = useSelector(
    (state: RootState) => state.app.premiumPopupDismissedAt,
  );

  const [autoOpen, setAutoOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;

    if (premiumPopupDismissedAt) {
      const lastDismissed = new Date(premiumPopupDismissedAt).getTime();
      const now = new Date().getTime();
      const diff = now - lastDismissed;
      const twentyFourHours = 24 * 60 * 60 * 1000;

      if (diff < twentyFourHours) {
        return;
      }
    }

    setAutoOpen(true);
  }, [isAuthenticated, premiumPopupDismissedAt]);

  const handleClose = () => {
    dispatch(setPremiumPopupDismissedAt(new Date().toISOString()));
    setAutoOpen(false);
    dispatch(togglePremiumModal(false));
  };

  return (
    <PremiumDialog
      open={isPremiumModalOpen || autoOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        } else if (!isPremiumModalOpen) {
          dispatch(togglePremiumModal(true));
        }
      }}
      variant="plans"
    />
  );
}
