"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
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
import { DollarSign, CheckCircle2 } from "lucide-react";
import { OnboardingFormData } from "../../types";

export function FinanceStep() {
  const { control, setValue } = useFormContext<OnboardingFormData>();
  const selectedCurrency = useWatch({
    control,
    name: "selectedCurrency",
  });
  const selectedBudgetCats =
    useWatch({
      control,
      name: "selectedBudgetCats",
    }) ?? [];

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
      <CardHeader className="text-center space-y-3 pb-2 pt-6">
        <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
          <DollarSign className="h-8 w-8 text-emerald-500" />
        </div>
        <div className="space-y-1">
          <CardTitle className="text-xl">
            {ONBOARDING_MESSAGES.financeTitle}
          </CardTitle>
          <CardDescription>{ONBOARDING_MESSAGES.financeDesc}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col justify-start space-y-4 py-4 overflow-y-auto">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Currency</label>
          <Controller
            control={control}
            name="selectedCurrency"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                data-cy="onboarding-currency-select"
              >
                <SelectTrigger className="h-11">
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

        <div className="space-y-1.5">
          <label className="text-sm font-medium">
            Monthly Income{" "}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </label>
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
          <label className="text-sm font-medium">
            Monthly Savings Goal{" "}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </label>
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

        <div className="space-y-2">
          <label className="text-sm font-medium">
            Budget Categories{" "}
            <span className="text-muted-foreground font-normal">
              (pick what applies)
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {BUDGET_CATEGORIES.map((cat) => {
              const selected = selectedBudgetCats.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleBudgetCat(cat.id)}
                  data-cy={`onboarding-budget-cat-\${cat.id}`}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm transition-all w-fit",
                    selected
                      ? "border-primary bg-primary/10 text-primary font-medium"
                      : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  <cat.icon className="h-4 w-4" />
                  <span className="text-xs whitespace-nowrap">{cat.label}</span>
                  {selected && (
                    <CheckCircle2 className="h-3 w-3 text-primary ml-1 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </div>
  );
}
