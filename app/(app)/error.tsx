"use client";

import * as Sentry from "@sentry/nextjs";
import { RotateCw } from "lucide-react";
import { useEffect } from "react";

import { PlateScreen } from "@/components/layout/plate-screen";
import { Button } from "@/components/ui/button";
import { Note } from "@/components/ui/plate-parts";

/** One page failed: the menu around it still works. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <PlateScreen lead={null} heading="Not loaded" single>
      <div className="pt-4 md:max-w-xl md:pt-3.5">
        <Note
          role="alert"
          data-cy="page-error"
          title="This page did not load."
          action={<Button icon={<RotateCw aria-hidden="true" />} onClick={reset} data-cy="page-error-retry">Try again</Button>}
        >
          Your data is safe, and the other pages still work.
        </Note>
      </div>
    </PlateScreen>
  );
}
