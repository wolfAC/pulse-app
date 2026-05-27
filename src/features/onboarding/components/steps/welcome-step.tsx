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
      <CardHeader className="text-center space-y-2 pb-2 pt-6">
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
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {ONBOARDING_MESSAGES.welcomeBanner}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto pt-3 pb-2">
        <p className="text-xs text-muted-foreground text-center mb-3">
          {ONBOARDING_MESSAGES.welcomeIntro}
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {ONBOARDING_FEATURES.map(({ icon, title, description }) => (
            <div
              key={title}
              className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/40"
            >
              <div className="mt-0.5 shrink-0">{icon}</div>
              <div>
                <p className="text-sm font-medium leading-tight">{title}</p>
                <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </div>
  );
}
