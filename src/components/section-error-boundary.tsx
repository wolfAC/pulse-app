"use client";

import { ErrorBoundary } from "@sentry/nextjs";
import { ReactElement, ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

interface SectionErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  description?: string;
  /** Override the default Empty fallback entirely. */
  fallback?: ReactElement;
}

/**
 * Isolates a dashboard/page section so a render error in it reports to Sentry
 * and shows the app's Empty-state fallback instead of crashing the whole page.
 */
export function SectionErrorBoundary({
  children,
  title = "This section couldn't load",
  description = "Something went wrong while loading this content. The issue has been reported and we're looking into it.",
  fallback,
}: SectionErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={({ resetError }) =>
        fallback ?? (
          <EmptyState
            className="mt-8"
            icon={TriangleAlert}
            title={title}
            description={description}
            action={{ label: "Try again", onClick: resetError, variant: "outline" }}
          />
        )
      }
    >
      {children}
    </ErrorBoundary>
  );
}
