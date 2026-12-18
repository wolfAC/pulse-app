"use client";

import { useRef } from "react";
import { useRegisterEmptyState } from "@/hooks/useEmptyStateVisible";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: "outline" | "default" | "secondary" | "ghost" | "link";
    dataCy?: string;
  };
  /** A second action next to the main one, e.g. a premium-gated import. Pass the finished element. */
  secondary?: React.ReactNode;
  isLoading?: boolean;
  className?: string;
  /** Center within the full available screen height instead of the default inline card. Use for a screen/tab's sole fallback, not for empty states embedded among other cards/widgets. */
  centered?: boolean;
  /** Set to false when nested inside a container that already renders its own dashed border (e.g. a Card switched to border-dashed for its empty state), to avoid a double border. Defaults to true. */
  bordered?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondary,
  isLoading,
  className,
  centered,
  bordered = true,
}: EmptyStateProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Only an empty state with its own action replaces the add FAB.
  useRegisterEmptyState(ref, Boolean(action));
  return (
    <div
      ref={ref}
      data-glass={bordered ? "" : undefined}
      className={cn(
        // safe-centre: when space is short, content starts at the top and the
        // parent scrolls instead of the icon/button being clipped off both ends
        "flex flex-col items-center justify-center-safe px-6 text-center space-y-4",
        centered ? "min-h-full py-12" : "py-12",
        bordered && "rounded-3xl border border-border bg-card/60 shadow-surface",
        className,
      )}
    >
      <div className="icon-tile size-16 rounded-[1.25rem] text-primary-emphasis">
        <Icon aria-hidden="true" className="size-7" strokeWidth={1.75} />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-[1.0625rem] font-semibold tracking-tight">{title}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground max-w-xs mx-auto">
          {description}
        </p>
      </div>
      {(action || secondary) && (
        <div className="mt-1 flex w-full max-w-xs flex-col items-center gap-3">
          {action && (
            <Button
              variant={action.variant || "default"}
              className="rounded-full"
              onClick={action.onClick}
              disabled={isLoading}
              data-cy={action.dataCy}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Loading...
                </span>
              ) : (
                action.label
              )}
            </Button>
          )}
          {action && secondary && (
            // Two ways to get started: make it clear it is one or the other.
            <div role="separator" aria-label="or" className="flex w-full items-center gap-3 text-xs font-medium tracking-widest text-muted-foreground">
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
              <span aria-hidden="true">OR</span>
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
          )}
          {secondary}
        </div>
      )}
    </div>
  );
}
