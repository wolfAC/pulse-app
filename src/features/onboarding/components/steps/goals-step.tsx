"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CARD_BODY_CLASS,
  GOAL_PRESETS,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { useFormContext, useWatch } from "react-hook-form";
import { OnboardingFormData } from "../../types";
import { Target, CheckCircle2 } from "lucide-react";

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
      <CardHeader className="text-center space-y-3 pb-2 pt-6">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <Target className="h-8 w-8 text-primary" />
        </div>
        <div className="space-y-1">
          <CardTitle className="text-xl">
            {ONBOARDING_MESSAGES.goalsTitle}
          </CardTitle>
          <CardDescription>{ONBOARDING_MESSAGES.goalsDesc}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col pt-4 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 flex-1">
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
                  "relative flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all duration-200",
                  isSelected
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-border hover:border-primary/50 hover:bg-secondary/50",
                )}
              >
                <div
                  className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 mt-0.5",
                    goal.color,
                  )}
                >
                  {goal.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm leading-tight">
                    {goal.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {goal.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 italic">
                    {goal.example}
                  </p>
                </div>
                {isSelected && (
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-center text-muted-foreground pt-3">
          {selectedGoals.length === 0
            ? ONBOARDING_MESSAGES.goalsSkipHint
            : ONBOARDING_MESSAGES.goalsSelected(selectedGoals.length)}
        </p>
      </CardContent>
    </div>
  );
}
