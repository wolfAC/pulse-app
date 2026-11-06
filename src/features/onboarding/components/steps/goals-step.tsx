"use client";

import { CardContent } from "@/components/ui/card";
import {
  CARD_BODY_CLASS,
  GOAL_PRESETS,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { useFormContext, useWatch } from "react-hook-form";
import { OnboardingFormData } from "../../types";
import { Check, Target } from "lucide-react";
import { StepHeader } from "./step-header";

export function GoalsStep() {
  const { control, setValue } = useFormContext<OnboardingFormData>();
  const selectedGoals =
    useWatch({
      control,
      name: "selectedGoals",
    }) ?? [];

  const toggleGoal = (id: string) => {
    setValue(
      "selectedGoals",
      selectedGoals.includes(id)
        ? selectedGoals.filter((g) => g !== id)
        : [...selectedGoals, id],
    );
  };

  return (
    <div className={CARD_BODY_CLASS}>
      <StepHeader
        icon={Target}
        tone="text-info"
        title={ONBOARDING_MESSAGES.goalsTitle}
        description={ONBOARDING_MESSAGES.goalsDesc}
      />
      <CardContent className="flex-1 flex flex-col py-5 overflow-y-auto no-scrollbar">
        <div className="grid grid-cols-2 gap-2.5">
          {GOAL_PRESETS.map((goal) => {
            const isSelected = selectedGoals.includes(goal.id);
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => toggleGoal(goal.id)}
                data-cy={`onboarding-goal-${goal.id}`}
                aria-pressed={isSelected}
                className={cn(
                  "pressable relative flex flex-col items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors duration-200",
                  isSelected
                    ? "border-primary bg-primary/8 ring-1 ring-primary"
                    : "border-border bg-card hover:border-primary/40",
                )}
              >
                <div
                  className={cn(
                    "icon-tile size-10 rounded-xl",
                    goal.iconColor,
                  )}
                >
                  {goal.icon}
                </div>
                <span
                  className={cn(
                    "absolute right-3 top-3 flex size-5 items-center justify-center rounded-full border transition-colors duration-200",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border",
                  )}
                  aria-hidden="true"
                >
                  {isSelected && <Check className="size-3" strokeWidth={3} />}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm leading-tight">
                    {goal.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">
                    {goal.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-center text-muted-foreground pt-4" aria-live="polite">
          {selectedGoals.length === 0
            ? ONBOARDING_MESSAGES.goalsSkipHint
            : ONBOARDING_MESSAGES.goalsSelected(selectedGoals.length)}
        </p>
      </CardContent>
    </div>
  );
}
