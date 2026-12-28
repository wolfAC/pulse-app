import { useController, useFormContext } from "react-hook-form";

import { cn } from "@/lib/utils";

import { GOAL_PRESETS, ONBOARDING_MESSAGES } from "../../constants";
import type { OnboardingFormData, StepProps } from "../../types";
import { Question } from "../question";

export function GoalsStep(nav: StepProps) {
  const { control } = useFormContext<OnboardingFormData>();
  const { field } = useController({ control, name: "selectedGoals" });
  const picked = field.value;

  const toggle = (id: string) =>
    field.onChange(picked.includes(id) ? picked.filter((goal) => goal !== id) : [...picked, id]);

  return (
    <Question
      step="goals"
      title={ONBOARDING_MESSAGES.goalsTitle}
      titleSize={{ phone: 46, wide: 80 }}
      focusTitle
      hint={ONBOARDING_MESSAGES.goalsHint}
      label={picked.length ? ONBOARDING_MESSAGES.continue : ONBOARDING_MESSAGES.skip}
      {...nav}
    >
      <div
        role="group"
        aria-labelledby="goals-title"
        className="absolute inset-x-28 top-[calc(var(--l2)+(--spacing(16)))] grid gap-7 wide:inset-x-72 wide:top-[calc(var(--l2)+(--spacing(34)))] wide:grid-cols-2 wide:gap-x-28 wide:gap-y-12"
      >
        {GOAL_PRESETS.map(({ id, title, icon: Icon }, i) => {
          const on = picked.includes(id);
          // The halves stand apart until the goal is picked, like a button that isn't ready.
          const half = on ? "bg-(--cut-blue) text-white" : "bg-(--soft)";
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(id)}
              style={{ "--i": 2 + i } as React.CSSProperties}
              className="cut-rise flex text-left text-[max(15px,--spacing(18))] font-semibold tracking-[-0.02em] outline-offset-2 [--bh:--spacing(52)] focus-visible:outline-2 focus-visible:outline-current wide:text-[max(15px,--spacing(23))] wide:[--bh:--spacing(66)]"
              data-cy={`onboarding-goal-${id}`}
            >
              <span className={cn("cut-left flex flex-1 items-center pl-18", half, !on && "-translate-x-9")}>
                {title}
              </span>
              <span
                className={cn("cut-right flex shrink-0 items-center justify-end pr-20", half, !on && "translate-x-9")}
              >
                <Icon className="size-[1.1em]" strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </Question>
  );
}
