"use client";

import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { WELCOME_MESSAGES } from "@/features/welcome/constants";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/** First screen for a new device: pick Login or Register. */
export function WelcomeScreen() {
  return (
    <AuthSplitLayout fullScreenMobile heroSize="full">
      <div className="flex w-full min-h-0 flex-1 flex-col lg:mx-auto lg:max-h-215 lg:max-w-lg">
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-surface">
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-8 overflow-y-auto px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-1 lg:justify-center lg:gap-10 lg:py-12">
            <div className="space-y-3 lg:text-center">
              <CardTitle className="text-[2.25rem] font-extrabold leading-tight tracking-[-0.03em] lg:text-[1.75rem] lg:font-bold">
                {WELCOME_MESSAGES.title}
              </CardTitle>
              <CardDescription className="text-[0.9375rem] leading-relaxed">
                {WELCOME_MESSAGES.description}
              </CardDescription>
            </div>

            <div className="flex items-center justify-between gap-4">
              <Link
                href="/login"
                data-cy="welcome-login-button"
                className="inline-flex min-h-11 items-center rounded-lg px-1 text-base font-semibold text-foreground underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {WELCOME_MESSAGES.login}
              </Link>
              <Link
                href="/onboarding"
                data-cy="welcome-register-button"
                className="group inline-flex min-h-11 items-center gap-3 rounded-full text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {WELCOME_MESSAGES.register}
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform duration-200 group-hover:translate-x-0.5 group-active:scale-95"
                >
                  <ArrowRight className="size-5" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
