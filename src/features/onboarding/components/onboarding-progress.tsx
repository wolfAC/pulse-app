import { ONBOARDING_STEPS } from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";

const RING_SIZE = 48;
const RING_STROKE = 4;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Step tracker: a progress ring that fills as you advance, with the current
 * step number inside and the step name beside it. The "hero" variant sits on
 * the coloured mobile header (primary-foreground tints); the "card" variant is
 * the desktop one at the top of the card.
 */
export function OnboardingProgress({
  currentStep,
  variant,
  className,
}: {
  currentStep: number;
  variant: "hero" | "card";
  className?: string;
}) {
  const hero = variant === "hero";
  const total = ONBOARDING_STEPS.length;
  const title =
    ONBOARDING_STEPS.find((step) => step.id === currentStep)?.title ?? "";
  const offset = RING_CIRCUMFERENCE * (1 - currentStep / total);

  const ring = (
    <div
      className="relative shrink-0"
      style={{ width: RING_SIZE, height: RING_SIZE }}
    >
      <svg
        width={RING_SIZE}
        height={RING_SIZE}
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        className="-rotate-90"
      >
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
          className={hero ? "stroke-primary-foreground/25" : "stroke-foreground/15"}
        />
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={offset}
          className={cn(
            "transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.33,1,0.68,1)]",
            hero ? "stroke-primary-foreground" : "stroke-primary",
          )}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center font-bold tabular-nums",
          hero ? "text-base text-primary-foreground" : "text-sm text-foreground",
        )}
      >
        {hero ? currentStep : `${currentStep}/${total}`}
      </span>
    </div>
  );

  return (
    <div
      className={cn(
        "flex items-center gap-3",
        hero
          ? "flex-row-reverse text-primary-foreground drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
          : "",
        className,
      )}
      aria-hidden="true"
      data-cy="onboarding-progress"
    >
      {ring}
      {hero ? (
        <div className="min-w-0 text-right">
          <p className="text-sm font-semibold leading-tight text-primary-foreground">
            {title}
          </p>
          <p className="mt-0.5 text-xs font-medium tabular-nums text-primary-foreground/80">
            {currentStep} / {total}
          </p>
        </div>
      ) : (
        <span className="sr-only">
          {title} {currentStep} / {total}
        </span>
      )}
    </div>
  );
}
