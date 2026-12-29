"use client";

import { ErrorBoundary } from "@sentry/nextjs";
import { ReactElement, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Note } from "@/components/ui/plate-parts";

interface SectionErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  description?: string;
  /** Takes the place of the note. */
  fallback?: ReactElement;
}

/** Keeps a render error to its own part of a page: it is reported, and a note takes the part's place. */
export function SectionErrorBoundary({
  children,
  title = "This part did not load.",
  description = "The rest of the page still works.",
  fallback,
}: SectionErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={({ resetError }) =>
        fallback ?? (
          <Note role="alert" data-cy="section-error" title={title} action={<Button variant="outline" onClick={resetError}>Try again</Button>}>
            {description}
          </Note>
        )
      }
    >
      {children}
    </ErrorBoundary>
  );
}
