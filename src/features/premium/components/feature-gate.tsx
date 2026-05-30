"use client";

import { PremiumFeature } from "@/lib/premium";
import { usePremium } from "../hooks/usePremium";

import { Lock } from "lucide-react";
import { useDispatch } from "react-redux";
import { togglePremiumModal } from "@/store/slices/app";
interface FeatureGateProps {
  feature: PremiumFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ children, fallback }: FeatureGateProps) {
  const { premiumStatus, isLoading } = usePremium();
  const dispatch = useDispatch();

  const hasAccess = premiumStatus.isPremium;

  const triggerUpgrade = () => {
    dispatch(togglePremiumModal(true));
  };

  if (isLoading)
    return <div className="animate-pulse bg-muted h-full w-full rounded-lg" />;

  if (!hasAccess) {
    return fallback || (
      <div className="relative group">
        <div
          className="absolute inset-0 z-10 cursor-pointer"
          onClick={triggerUpgrade}
        />
        <div className="opacity-50 grayscale pointer-events-none">
          {children}
        </div>
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div
            className="bg-background/90 backdrop-blur-sm p-3 rounded-xl border shadow-xl flex flex-col items-center gap-2 cursor-pointer pointer-events-auto transition-transform hover:scale-105"
            onClick={triggerUpgrade}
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
    <div
      className={cn(
        "px-2 py-0.5 rounded-full bg-linear-to-r from-amber-400 to-orange-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm",
        className,
      )}
    >
      Premium
    </div>
  );
}

function cn(...classes: (string | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}
