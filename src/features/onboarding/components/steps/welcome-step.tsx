"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CARD_BODY_CLASS,
  ONBOARDING_FEATURES,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { ShieldCheck, Zap } from "lucide-react";

export function WelcomeStep() {
  return (
    <div className={CARD_BODY_CLASS}>
      <CardHeader className="text-center space-y-3 pb-4 pt-8">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <Zap className="h-8 w-8 text-primary" />
        </div>
        <CardTitle className="text-2xl sm:text-3xl">
          {ONBOARDING_MESSAGES.welcomeTitle}
        </CardTitle>
        <CardDescription className="text-sm">
          {ONBOARDING_MESSAGES.welcomeDesc}
        </CardDescription>
        <div className="flex items-center justify-center gap-1.5 mt-1 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 w-fit mx-auto">
          <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-600 shrink-0" />
          <span className="text-[10px] sm:text-xs text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
            {ONBOARDING_MESSAGES.welcomeBanner}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-2 pb-4 px-6 flex flex-col min-h-0 overflow-hidden">
        <p className="text-xs text-muted-foreground text-center mb-4 shrink-0">
          {ONBOARDING_MESSAGES.welcomeIntro}
        </p>
        <div className="flex-1 min-h-0 sm:overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-2 gap-3">
            {ONBOARDING_FEATURES.map(({ icon, iconBg, title, description }) => (
              <div
                key={title}
                className="flex flex-col sm:flex-row items-center sm:items-start gap-2.5 sm:gap-3 p-3.5 rounded-xl border border-border/50 bg-secondary/30 text-center sm:text-left"
              >
                <div className={`shrink-0 flex items-center justify-center w-10 h-10 rounded-lg ${iconBg}`}>
                  {icon}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight">{title}</p>
                  <p className="hidden sm:block text-xs text-muted-foreground leading-tight mt-1">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </div>
  );
}
