"use client";

import { cn } from "@/lib/utils";
import { ShieldCheck, Zap } from "lucide-react";

import {
  ONBOARDING_FEATURES,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";

/**
 * Brand lockup reused across the auth screens. Rendered full-size in the
 * desktop side panel and as a compact mobile header inside each form.
 */
export function AuthBrand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Zap className="size-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-semibold text-base">Pulse</span>
        <span className="text-xs text-muted-foreground">Dashboard</span>
      </div>
    </div>
  );
}

/**
 * Split-screen shell for the authentication screens. A subtle gradient brand
 * panel showcasing the product features sits on the left (desktop only) while
 * the form lives on the right.
 */
export function AuthSplitLayout({
  children,
  fullScreenMobile,
}: {
  children: React.ReactNode;
  fullScreenMobile?: boolean;
}) {
  return (
    <div className="h-screen w-full flex overflow-hidden">
      {/* Left brand / feature panel — desktop only */}
      <aside className="hidden lg:flex lg:w-[45%] xl:w-1/2 flex-col justify-center gap-8 p-10 xl:p-14 border-r border-border/50 bg-linear-to-br from-primary/10 via-background to-background">
        <AuthBrand />

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold leading-tight">
            {ONBOARDING_MESSAGES.welcomeTitle}
          </h1>
          <p className="text-base text-muted-foreground max-w-md">
            {ONBOARDING_MESSAGES.welcomeDesc}
          </p>
        </div>

        <ul className="space-y-4 max-w-md">
          {ONBOARDING_FEATURES.map(({ icon, iconBg, title, description }) => (
            <li key={title} className="flex items-start gap-3">
              <div
                className={`shrink-0 flex items-center justify-center w-10 h-10 rounded-lg ${iconBg}`}
              >
                {icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{title}</p>
                <p className="text-xs text-muted-foreground leading-tight mt-1">
                  {description}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 w-fit">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {ONBOARDING_MESSAGES.welcomeBanner}
          </span>
        </div>
      </aside>

      {/* Right form region */}
      <main
        className={cn(
          "flex-1 flex flex-col overflow-y-auto",
          fullScreenMobile
            ? "lg:items-center lg:justify-center lg:p-6"
            : "items-center justify-center p-4 sm:p-6",
        )}
      >
        {children}
      </main>
    </div>
  );
}
