import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

/**
 * Shared heading for every onboarding step. CardTitle keeps its
 * data-slot so the flow can move focus to it on step change.
 */
export function StepHeader({
  icon: Icon,
  tone,
  title,
  description,
}: {
  icon: LucideIcon;
  /** Icon colour class for the neutral icon tile, e.g. "text-primary". */
  tone: string;
  title: string;
  description: string;
}) {
  return (
    <CardHeader className="shrink-0 gap-0 pt-6 pb-2 sm:pt-7">
      <div
        className={cn(
          "icon-tile mb-4 size-11 rounded-2xl",
          tone,
        )}
      >
        <Icon className="size-5.5" aria-hidden="true" />
      </div>
      <CardTitle className="text-[1.625rem] font-bold leading-tight tracking-[-0.025em] outline-none">
        {title}
      </CardTitle>
      <CardDescription className="mt-1.5 text-[0.9375rem] leading-relaxed">
        {description}
      </CardDescription>
    </CardHeader>
  );
}
