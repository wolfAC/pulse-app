"use client";

import { useAuth } from "@/providers/AuthProvider";
import { usePremium } from "../hooks/usePremium";
import { PREMIUM_FEATURES, PremiumFeature } from "@/lib/premium";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Lock } from "lucide-react";
import { useState } from "react";

interface FeatureGateProps {
  feature: PremiumFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { isAuthenticated } = useAuth();
  const { premiumStatus, isLoading } = usePremium();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const hasAccess = premiumStatus.isPremium;

  if (isLoading) return <div className="animate-pulse bg-muted h-full w-full rounded-lg" />;

  if (!hasAccess) {
    return (
      <div className="relative group">
        <div className="absolute inset-0 z-10 cursor-pointer" onClick={() => setIsModalOpen(true)} />
        <div className="opacity-50 grayscale pointer-events-none">
          {children}
        </div>
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div
            className="bg-background/90 backdrop-blur-sm p-3 rounded-xl border shadow-xl flex flex-col items-center gap-2 cursor-pointer pointer-events-auto transition-transform hover:scale-105"
            onClick={() => setIsModalOpen(true)}
          >
            <Lock className="size-5 text-primary" />
            <span className="text-xs font-bold">Upgrade to Premium</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function PremiumBadge({ className }: { className?: string }) {
  const { premiumStatus } = usePremium();
  if (!premiumStatus.isPremium) return null;

  return (
    <div className={cn("px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm", className)}>
      Premium
    </div>
  );
}

function cn(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}
