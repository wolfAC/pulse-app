"use client";

import { CardContent } from "@/components/ui/card";
import { currencies } from "@/features/finance/constants";
import {
  BUDGET_CATEGORIES,
  CARD_BODY_CLASS,
  GOAL_PRESETS,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { OnboardingFormData } from "../../types";
import { StepHeader } from "./step-header";

export function FinishStep() {
  const { control } = useFormContext<OnboardingFormData>();
  const name = useWatch({ control, name: "name" });
  const email = useWatch({ control, name: "email" });
  const selectedCurrency = useWatch({ control, name: "selectedCurrency" });
  const monthlyIncome = useWatch({ control, name: "monthlyIncome" });
  const selectedBudgetCats =
    useWatch({ control, name: "selectedBudgetCats" }) ?? [];
  const selectedGoals = useWatch({ control, name: "selectedGoals" }) ?? [];

  const currencySymbol =
    currencies
      .find((c) => c.value === selectedCurrency)
      ?.label.match(/\((.+)\)/)?.[1] ?? "₹";

  const summary = [
    { label: "Name", value: name || "User" },
    { label: "Email", value: email },
    {
      label: "Currency",
      value:
        currencies.find((c) => c.value === selectedCurrency)?.label ??
        selectedCurrency,
    },
    ...(Number(monthlyIncome) > 0
      ? [
          {
            label: "Income",
            value: `${currencySymbol}${Number(monthlyIncome).toLocaleString()}/mo`,
          },
        ]
      : []),
    ...(selectedBudgetCats.length > 0
      ? [
          {
            label: "Budgets",
            value: selectedBudgetCats
              .map((id) => BUDGET_CATEGORIES.find((c) => c.id === id)?.label)
              .filter(Boolean)
              .join(", "),
          },
        ]
      : []),
  ];

  return (
    <div className={CARD_BODY_CLASS}>
      <StepHeader
        icon={CheckCircle2}
        tone="text-success"
        title={ONBOARDING_MESSAGES.finishTitle}
        description={ONBOARDING_MESSAGES.finishDesc(name)}
      />

      <CardContent className="flex-1 overflow-y-auto no-scrollbar py-5 flex flex-col gap-4">
        <section aria-labelledby="finish-setup-label">
          <h4
            id="finish-setup-label"
            className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {ONBOARDING_MESSAGES.finishSetupLabel}
          </h4>
          <dl className="divide-y divide-border rounded-2xl border border-border bg-muted/30">
            {summary.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 px-4 py-3"
              >
                <dt className="shrink-0 text-sm text-muted-foreground">
                  {row.label}
                </dt>
                <dd className="min-w-0 truncate text-right text-sm font-medium">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {selectedGoals.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedGoals.map((goalId) => {
              const goal = GOAL_PRESETS.find((g) => g.id === goalId);
              if (!goal) return null;
              return (
                <div
                  key={goalId}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-medium border flex items-center gap-1.5 [&_svg]:size-3.5",
                    goal.color,
                  )}
                >
                  {goal.icon}
                  <span className="text-foreground">{goal.title}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-auto flex items-start gap-2.5 pt-1">
          <ShieldCheck className="size-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-semibold text-foreground">
              {ONBOARDING_MESSAGES.finishPrivacyTitle}.
            </span>{" "}
            {ONBOARDING_MESSAGES.finishPrivacyDesc}
          </p>
        </div>
      </CardContent>
    </div>
  );
}
