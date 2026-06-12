"use client";

import { ErrorBoundary } from "@sentry/nextjs";
import { ReactElement, ReactNode } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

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
          <Empty className="mt-8 border-2">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TriangleAlert className="text-muted-foreground" />
              </EmptyMedia>
              <EmptyTitle>{title}</EmptyTitle>
              <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={resetError}>
                <RotateCw className="size-4" />
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        )
      }
    >
      {children}
    </ErrorBoundary>
  );
}
