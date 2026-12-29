"use client";

import { useRef } from "react";
import { useRegisterEmptyState } from "@/hooks/useEmptyStateVisible";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Plus, type LucideIcon } from "lucide-react";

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
}: EmptyStateProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Only an empty state with its own action replaces the add FAB.
  useRegisterEmptyState(ref, Boolean(action));
  return (
    <div
      ref={ref}
      className={cn(
        // safe-centre: when space is short, content starts at the top and the
        // parent scrolls instead of the icon/button being clipped off both ends
        "flex flex-col items-center justify-center-safe px-6 text-center space-y-4",
        centered ? "min-h-full py-12" : "py-12",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-11 text-primary-emphasis" strokeWidth={1.75} />
      <div className="space-y-1.5">
        <h3 className="text-[1.625rem] leading-tight font-bold tracking-[-0.035em]">{title}</h3>
        <p className="mx-auto max-w-xs text-muted-foreground">
          {description}
        </p>
      </div>
      {(action || secondary) && (
        <div className="mt-1 flex w-full max-w-xs flex-col items-center gap-3">
          {action && (
            <Button
              variant={action.variant || "default"}
              size="lg"
              className="w-full max-w-72"
              icon={<Plus aria-hidden="true" />}
              onClick={action.onClick}
              disabled={isLoading}
              data-cy={action.dataCy}
            >
              {action.label}
            </Button>
          )}
          {action && secondary && (
            <span className="text-muted-foreground">or</span>
          )}
          {secondary}
        </div>
      )}
    </div>
  );
}
