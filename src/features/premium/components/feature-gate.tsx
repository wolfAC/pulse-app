"use client";

import { PremiumFeature, FEATURE_MAP } from "@/lib/premium";
import { usePremium } from "../hooks/usePremium";

import { Lock } from "lucide-react";
import { useDispatch } from "react-redux";
import { togglePremiumModal } from "@/store/slices/app";
interface FeatureGateProps {
  feature: PremiumFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { hasFeature, isLoading } = usePremium();
  const dispatch = useDispatch();

  const triggerUpgrade = () => {
    dispatch(togglePremiumModal(true));
  };

  if (isLoading)
    return (
      <div className="animate-pulse bg-muted h-full min-h-32 w-full rounded-lg" />
    );

  if (!hasFeature(feature)) {
    return (
      fallback || (
        <div className="relative group">
          <div className="opacity-40 grayscale pointer-events-none">
            {children}
          </div>
          <div
            role="button"
            tabIndex={0}
            aria-label={`Upgrade to unlock ${FEATURE_MAP[feature]}`}
            className="absolute inset-0 z-10 cursor-pointer flex items-center justify-center bg-background/40 backdrop-blur-[2px] rounded-[inherit] transition-all group-hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={triggerUpgrade}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerUpgrade();
              }
            }}
          >
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background border shadow-sm">
              <Lock className="size-3" />
              <span className="text-[10px] font-bold uppercase tracking-tight">
                Upgrade
              </span>
            </div>
          </div>
        </div>
      )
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
