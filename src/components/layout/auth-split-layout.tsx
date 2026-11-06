"use client";

import { cn } from "@/lib/utils";
import { ShieldCheck } from "lucide-react";
import { PulseWordmark } from "@/components/ui/pulse-logo";

import {
  ONBOARDING_FEATURES,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";

/**
 * Brand lockup reused across the auth screens. Rendered full-size in the
 * desktop side panel and as a compact mobile header inside each form.
 */
export function AuthBrand({
  className,
  compact,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center", className)}>
      {/* The wordmark's p is the logo mark, so no separate icon. */}
      <PulseWordmark logoP className={cn("w-auto", compact ? "h-8" : "h-10")} />
    </div>
  );
}

// The brand panel is always the navy brand ink regardless of theme, so the
// logo glyph is pinned to white.
const BRAND_PANEL_STYLE = {
  "--brand-glyph": "#ffffff",
  backgroundColor: "#0b1736",
} as React.CSSProperties;

/**
 * Split-screen shell for the authentication screens. A navy brand panel
 * showcasing the product features sits on the left (desktop only) while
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
    <div className="h-dvh w-full flex overflow-hidden bg-background safe-top">
      {/* Left brand / feature panel — desktop only */}
      <aside
        style={BRAND_PANEL_STYLE}
        className="relative hidden lg:flex lg:w-[45%] xl:w-1/2 flex-col justify-between gap-6 p-10 xl:px-14 text-white overflow-hidden [@media(max-height:760px)]:py-7"
      >
        <AuthBrand />

        <div className="space-y-7 max-w-lg [@media(max-height:760px)]:space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-medium text-white/60">
              {ONBOARDING_MESSAGES.welcomeTitle}
            </p>
            <h1 className="text-[2.5rem] xl:text-[2.75rem] font-bold leading-[1.08] tracking-[-0.03em] text-balance [@media(max-height:760px)]:text-[2.125rem]">
              {ONBOARDING_MESSAGES.welcomeHeadline}{" "}
              <span className="text-[#8EA9FF]">
                {ONBOARDING_MESSAGES.welcomeHeadlineAccent}
              </span>
            </h1>
            <p className="text-base text-white/70 leading-relaxed">
              {ONBOARDING_MESSAGES.welcomeDesc}
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-2.5 [@media(max-height:600px)]:hidden">
            {ONBOARDING_FEATURES.map(({ icon, title, description }) => (
              <li
                key={title}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 [&_svg]:size-4.5 [&_svg]:text-white">
                  {icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">{title}</p>
                  <p className="mt-0.5 truncate text-xs leading-snug text-white/60 [@media(max-height:680px)]:hidden">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/60">
          <ShieldCheck className="size-4 shrink-0 text-[#8EA9FF]" aria-hidden="true" />
          <span>{ONBOARDING_MESSAGES.welcomeBanner}</span>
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
