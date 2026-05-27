"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { currencies } from "@/features/finance/constants";
import {
  CARD_BODY_CLASS,
  GOAL_PRESETS,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  DollarSign,
  Mail,
  ShieldCheck,
  Target,
  User,
  Wallet,
} from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { OnboardingFormData } from "../../types";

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

  return (
    <div className={CARD_BODY_CLASS}>
      <CardHeader className="text-center space-y-2 pb-2 pt-6 shrink-0">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-primary" />
        </div>
        <CardTitle className="text-xl">
          {ONBOARDING_MESSAGES.finishTitle}
        </CardTitle>
        <CardDescription>
          {ONBOARDING_MESSAGES.finishDesc(name)}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto py-3 flex flex-col gap-3">
        <div className="p-3 rounded-xl bg-secondary/50 space-y-2">
          <h4 className="font-medium text-xs text-muted-foreground uppercase tracking-wider">
            {ONBOARDING_MESSAGES.finishSetupLabel}
          </h4>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm">{name || "User"}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm truncate">{email}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <DollarSign className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm">
                {currencies.find((c) => c.value === selectedCurrency)?.label ??
                  selectedCurrency}
                {monthlyIncome &&
                  ` · ${currencySymbol}${Number(monthlyIncome).toLocaleString()}/mo`}
              </span>
            </div>
            {selectedBudgetCats.length > 0 && (
              <div className="flex items-center gap-2.5">
                <Wallet className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-sm">
                  {selectedBudgetCats.length} budget
                  {selectedBudgetCats.length > 1 ? "ies" : "y"}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Target className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm">
                {selectedGoals.length > 0
                  ? `${selectedGoals.length} focus area${selectedGoals.length > 1 ? "s" : ""}`
                  : "No goals selected yet"}
              </span>
            </div>
          </div>
        </div>

        {selectedGoals.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedGoals.map((goalId) => {
              const goal = GOAL_PRESETS.find((g) => g.id === goalId);
              if (!goal) return null;
              return (
                <div
                  key={goalId}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-xs font-medium border flex items-center gap-1",
                    goal.color,
                  )}
                >
                  {goal.icon}
                  {goal.title}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/8">
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {ONBOARDING_MESSAGES.finishPrivacyTitle}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {ONBOARDING_MESSAGES.finishPrivacyDesc}
            </p>
          </div>
        </div>
      </CardContent>
    </div>
  );
}
