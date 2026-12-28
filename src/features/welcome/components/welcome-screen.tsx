"use client";

import { CutButtonLink, CutChoice, CutScreen, CutTextLink, CutTitle } from "@/components/layout/cut-screen";
import { ZensoLogo } from "@/components/ui/zenso-logo";
import { WELCOME_MESSAGES } from "@/features/welcome/constants";

/** First screen for a new device: pick Register or Login. */
export function WelcomeScreen() {
  return (
    <CutScreen
      screen="welcome"
      tones={["cover", "blue"]}
      upper={
        <CutTitle
          above={
            <ZensoLogo className="mb-26 h-46 w-auto [--brand-accent:#5468ff] [--brand-glyph:currentColor] wide:mb-34 wide:h-60" />
          }
        >
          {WELCOME_MESSAGES.title}
        </CutTitle>
      }
      lower={
        <CutChoice text={WELCOME_MESSAGES.description}>
          <CutButtonLink href="/onboarding" data-cy="welcome-register-button">
            {WELCOME_MESSAGES.register}
          </CutButtonLink>
          <CutTextLink href="/login" data-cy="welcome-login-button">
            {WELCOME_MESSAGES.login}
          </CutTextLink>
        </CutChoice>
      }
    />
  );
}
