import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MOBILE_TITLE_ACCENT } from "@/components/layout/auth-split-layout";
import { cn } from "@/lib/utils";

/**
 * Shared heading for every onboarding step. CardTitle keeps its
 * data-slot so the flow can move focus to it on step change.
 */
export function StepHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <CardHeader className="shrink-0 gap-0 pt-6 pb-2 sm:pt-7 lg:pt-5 lg:pr-24">
      <CardTitle className={cn("text-[1.625rem] font-bold leading-tight tracking-[-0.025em] outline-none max-lg:text-[1.875rem] max-lg:font-extrabold", MOBILE_TITLE_ACCENT)}>
        {title}
      </CardTitle>
      <CardDescription className="mt-3 lg:mt-1.5 text-[0.9375rem] leading-relaxed">
        {description}
      </CardDescription>
    </CardHeader>
  );
}
