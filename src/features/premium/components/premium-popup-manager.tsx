"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { PremiumModal } from "./premium-modal";

export function PremiumPopupManager() {
  const { isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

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

    setIsOpen(true);
  }, [isAuthenticated]);

  const handleClose = () => {
    localStorage.setItem("premiumPopupDismissedAt", new Date().toISOString());
    setIsOpen(false);
  };

  return (
    <PremiumModal
      open={isOpen}
      onOpenChange={(open) => (open ? setIsOpen(true) : handleClose())}
    />
  );
}
