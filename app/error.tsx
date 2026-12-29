"use client";

import * as Sentry from "@sentry/nextjs";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

import { CUT_TEXT_ACTION, CutButton, CutChoice, CutScreen, CutTitle } from "@/components/layout/cut-screen";

/** The whole page failed, menu included. Errors inside a page are caught by app/(app)/error.tsx. */
export default function Error({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <CutScreen
      screen="welcome"
      tones={["cover", "blue"]}
      line={{ at: 1, from: 0 }}
      upper={<CutTitle autoFocus data-cy="error-title">Something went wrong</CutTitle>}
      lower={
        <CutChoice text="Your data is safe. Load the page again, or start from Home.">
          <CutButton icon={<RotateCw className="size-20" strokeWidth={2.4} aria-hidden="true" />} onClick={() => window.location.reload()} data-cy="error-reload">
            Reload
          </CutButton>
          <button type="button" className={CUT_TEXT_ACTION} onClick={() => window.location.assign("/")} data-cy="error-home">
            Go to Home
          </button>
        </CutChoice>
      }
    />
  );
}
