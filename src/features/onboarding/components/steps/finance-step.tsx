"use client";

import { CardContent } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CARD_BODY_CLASS,
  BUDGET_CATEGORIES,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { currencies } from "@/features/finance/constants";
import { Check, Wallet } from "lucide-react";
import { OnboardingFormData } from "../../types";
import { StepHeader } from "./step-header";

export function FinanceStep() {
  const { control, setValue } = useFormContext<OnboardingFormData>();
  const selectedCurrency = useWatch({ control, name: "selectedCurrency" });
  const selectedBudgetCats =
    useWatch({ control, name: "selectedBudgetCats" }) ?? [];

  const currencySymbol =
    currencies
      .find((c) => c.value === selectedCurrency)
      ?.label.match(/\((.+)\)/)?.[1] ?? "₹";

  const toggleBudgetCat = (id: string) => {
    setValue(
      "selectedBudgetCats",
      selectedBudgetCats.includes(id)
        ? selectedBudgetCats.filter((c) => c !== id)
        : [...selectedBudgetCats, id],
    );
  };

  return (
    <div className={CARD_BODY_CLASS}>
      <StepHeader
        icon={Wallet}
        tone="text-chart-2"
        title={ONBOARDING_MESSAGES.financeTitle}
        description={ONBOARDING_MESSAGES.financeDesc}
      />

      <CardContent className="flex-1 flex flex-col gap-5 py-5 overflow-y-auto no-scrollbar">
        {/* Currency */}
        <div className="space-y-1.5">
          <Label htmlFor="onboarding-currency">Currency</Label>
          <Controller
            control={control}
            name="selectedCurrency"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                data-cy="onboarding-currency-select"
              >
                <SelectTrigger id="onboarding-currency" className="h-11! w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        {/* Monthly Income + Savings Goal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="onboarding-income">
              Monthly income{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                {currencySymbol}
              </span>
              <Controller
                control={control}
                name="monthlyIncome"
                render={({ field }) => (
                  <CurrencyInput
                    {...field}
                    id="onboarding-income"
                    value={Number(field.value) || 0}
                    onValueChange={field.onChange}
                    currency={selectedCurrency}
                    data-cy="onboarding-income-input"
                    placeholder="0"
                    className="h-11 pl-8"
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onboarding-savings">
              Savings goal{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                {currencySymbol}
              </span>
              <Controller
                control={control}
                name="monthlySavingsGoal"
                render={({ field }) => (
                  <CurrencyInput
                    {...field}
                    id="onboarding-savings"
                    value={Number(field.value) || 0}
                    onValueChange={field.onChange}
                    currency={selectedCurrency}
                    data-cy="onboarding-savings-input"
                    placeholder="0"
                    className="h-11 pl-8"
                  />
                )}
              />
            </div>
          </div>
        </div>

        {/* Budget Categories */}
        <div className="space-y-2">
          <Label id="budget-categories-label">
            Budget categories{" "}
            <span className="text-muted-foreground font-normal">
              (pick what applies)
            </span>
          </Label>
          <div
            role="group"
            aria-labelledby="budget-categories-label"
            className="flex flex-wrap gap-2"
          >
            {BUDGET_CATEGORIES.map((cat) => {
              const selected = selectedBudgetCats.includes(cat.id);
              const Icon = selected ? Check : cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleBudgetCat(cat.id)}
                  data-cy={`onboarding-budget-cat-${cat.id}`}
                  aria-pressed={selected}
                  className={cn(
                    "pressable inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors duration-200",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      !selected && "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </div>
  );
}
