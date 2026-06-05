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
      const diff = Date.now() - premiumPopupDismissedAt;
      const twentyFourHours = 24 * 60 * 60 * 1000;

      if (diff < twentyFourHours) {
        return;
      }
    }

    setAutoOpen(true);
  }, [isAuthenticated, premiumPopupDismissedAt]);

  const handleClose = () => {
    dispatch(setPremiumPopupDismissedAt(Date.now()));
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
