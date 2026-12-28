"use client";

import { cn } from "@/lib/utils";
import { ShieldCheck } from "lucide-react";
import { ZenbuLogo } from "@/components/ui/zenbu-logo";
import { ContourPattern } from "@/components/layout/contour-pattern";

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
      <ZenbuLogo className={cn("w-auto", compact ? "h-6.5" : "h-8")} />
    </div>
  );
}

/** Soft drifting glow orbs spread across the whole desktop screen. */
function AmbientMotion() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="orb-anim absolute -left-24 top-1/3 size-80 rounded-full bg-[#4F6BFF]/25 blur-3xl"
        style={{ animation: "orb-drift 14s ease-in-out infinite" }}
      />
      <div
        className="orb-anim absolute bottom-0 left-[38%] size-96 rounded-full bg-[#8EA9FF]/15 blur-3xl"
        style={{ animation: "orb-drift 22s ease-in-out -9s infinite" }}
      />
      <div
        className="orb-anim absolute right-[8%] top-[40%] size-96 rounded-full bg-[#4F6BFF]/35 blur-3xl"
        style={{ animation: "orb-drift 26s ease-in-out -12s infinite" }}
      />
      <div
        className="orb-anim absolute -right-20 top-[8%] size-72 rounded-full bg-[#4F6BFF]/20 blur-3xl"
        style={{ animation: "orb-drift 18s ease-in-out -6s infinite reverse" }}
      />
    </div>
  );
}

/** Title treatment on mobile: left aligned with a thick brand underline. */
export const MOBILE_TITLE_ACCENT =
  "max-lg:underline max-lg:decoration-primary max-lg:decoration-3 max-lg:underline-offset-10";

/**
 * Desktop-only banner at the top of the auth cards (login, onboarding): the
 * same contour artwork and wave edge as the mobile hero, filled with the card
 * colour so it follows every theme. Artwork only, no copy.
 */
// Wave cut-out for the banner: opaque above the curve, transparent below it, so
// the card's glass shows through under the wave. Two layers overlap by 0.5rem to
// avoid a seam at the join.
const WAVE_MASK = {
  maskImage:
    "linear-gradient(#000, #000), url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 390 110' preserveAspectRatio='none'%3E%3Cpath d='M0 0H390V82C378 90 356 101 322 104C266 108 226 70 172 36C118 4 58 6 0 34Z'/%3E%3C/svg%3E\")",
  maskSize: "100% calc(100% - 3.5rem), 100% 4rem",
  maskPosition: "top, bottom",
  maskRepeat: "no-repeat",
  WebkitMaskImage:
    "linear-gradient(#000, #000), url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 390 110' preserveAspectRatio='none'%3E%3Cpath d='M0 0H390V82C378 90 356 101 322 104C266 108 226 70 172 36C118 4 58 6 0 34Z'/%3E%3C/svg%3E\")",
  WebkitMaskSize: "100% calc(100% - 3.5rem), 100% 4rem",
  WebkitMaskPosition: "top, bottom",
  WebkitMaskRepeat: "no-repeat",
} as React.CSSProperties;

export function AuthCardBanner() {
  return (
    <div
      aria-hidden="true"
      className="relative hidden h-[30%] shrink-0 lg:block"
    >
      {/* Colour box, masked to the wave. The card's overflow-hidden rounds its top corners. */}
      <div
        style={WAVE_MASK}
        className="absolute inset-0 overflow-hidden bg-primary text-primary-foreground"
      >
        <div
          className="orb-anim pointer-events-none absolute -inset-4 text-primary-foreground/55"
          style={{ animation: "orb-drift 30s ease-in-out infinite" }}
        >
          <ContourPattern />
        </div>
      </div>
    </div>
  );
}

/**
 * Mobile-only hero: a flat brand-colour block carrying only contour artwork,
 * with a deep S-shaped wave into the form. Token-driven (primary /
 * primary-foreground / background) so it follows light, dark and tint themes.
 */
function MobileHero({
  size,
  children,
}: {
  size: "full" | "tall" | "compact";
  children?: React.ReactNode;
}) {
  return (
    <header
      // The logo sits on the primary colour here, so its lower half is navy instead.
      style={{ "--brand-glyph": "#ffffff", "--brand-accent": "rgb(11 23 54 / 0.7)" } as React.CSSProperties}
      className={cn(
        "relative shrink-0 overflow-hidden bg-primary text-primary-foreground lg:hidden",
        // Entrance: the coloured section drops in from the top first
        "animate-in fade-in-0 slide-in-from-top-full duration-900 ease-[cubic-bezier(0.33,1,0.68,1)] fill-mode-both will-change-transform",
        size === "full" && "h-[clamp(18rem,62dvh,38rem)]",
        size === "tall" && "h-[40dvh] min-h-48",
        size === "compact" && "h-[clamp(8rem,20dvh,13rem)]",
      )}
    >
      <div
        aria-hidden="true"
        className="orb-anim pointer-events-none absolute -inset-4 text-primary-foreground/55"
        style={{ animation: "orb-drift 30s ease-in-out infinite" }}
      >
        <ContourPattern />
      </div>

      {/* The welcome hero is artwork only, like the reference */}
      {size !== "full" && (
        <AuthBrand
          compact
          className="relative z-20 px-5 pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-6"
        />
      )}

      {/* Optional content (e.g. onboarding step tracker) in the top-right corner, opposite the logo */}
      {children && (
        <div className="absolute right-5 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 sm:right-6">
          {children}
        </div>
      )}

      {/* Wave edge: filled with the page background so it matches every theme */}
      <svg
        aria-hidden="true"
        viewBox="0 0 390 110"
        preserveAspectRatio="none"
        className={cn(
          "absolute inset-x-0 -bottom-px z-10 w-full fill-background",
          size === "compact" ? "h-16" : "h-28",
        )}
      >
        <path d="M0 34 C58 6 118 4 172 36 C226 70 266 108 322 104 C356 101 378 90 390 82 V110 H0 Z" />
      </svg>
    </header>
  );
}

/**
 * Split-screen shell for the authentication screens. A navy brand panel
 * showcasing the product features sits on the left (desktop only) while
 * the form lives on the right.
 */
export function AuthSplitLayout({
  children,
  fullScreenMobile,
  heroSize = "tall",
  heroContent,
}: {
  children: React.ReactNode;
  fullScreenMobile?: boolean;
  /** Mobile hero height: full for the welcome screen, tall for short forms (login), compact for long ones. */
  heroSize?: "full" | "tall" | "compact";
  /** Mobile-only content rendered inside the coloured hero, above the wave. */
  heroContent?: React.ReactNode;
}) {
  return (
    <div className="relative isolate h-dvh w-full flex overflow-hidden bg-background lg:bg-[#0b1736] lg:safe-top">
      {/* Desktop: ONE continuous navy background with a soft drifting glow behind
          both the brand content and the card, so there is no visible split. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden lg:block">
        <AmbientMotion />
      </div>
      {/* Left brand / feature panel — desktop only */}
      <aside
        // Always navy, so the logo keeps its dark-mode colours in both themes.
        style={{ "--brand-glyph": "#b7c5ff", "--brand-accent": "#5468ff" } as React.CSSProperties}
        className="relative hidden lg:flex lg:w-[45%] xl:w-1/2 flex-col justify-between gap-6 p-10 xl:px-14 text-white overflow-hidden [@media(max-height:760px)]:py-7"
      >
        <AuthBrand className="relative z-10" />

        <div className="relative z-10 space-y-7 max-w-lg [@media(max-height:760px)]:space-y-5">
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

        <div className="relative z-10 flex items-center gap-2 text-xs text-white/60">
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
        <MobileHero size={heroSize}>{heroContent}</MobileHero>
        {/* On mobile the form area rises from the bottom after the hero lands */}
        <div className="relative z-10 -mt-1 flex min-h-0 w-full flex-1 flex-col bg-background max-lg:animate-in max-lg:fade-in-0 max-lg:slide-in-from-bottom-24 max-lg:duration-800 max-lg:delay-450 max-lg:ease-[cubic-bezier(0.33,1,0.68,1)] max-lg:fill-mode-both lg:mt-0 lg:contents">
          {children}
        </div>
      </main>
    </div>
  );
}
