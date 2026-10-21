"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { DollarSign } from "lucide-react";
import { OnboardingFormData } from "../../types";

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
                <SelectTrigger id="onboarding-currency" className="h-11!">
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

        {/* Monthly Income */}
        <div className="space-y-1.5">
          <Label htmlFor="onboarding-income">
            Monthly Income{" "}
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

        {/* Monthly Savings Goal */}
        <div className="space-y-1.5">
          <Label htmlFor="onboarding-savings">
            Monthly Savings Goal{" "}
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

        {/* Budget Categories */}
        <div className="space-y-1.5">
          <Label id="budget-categories-label">
            Budget Categories{" "}
            <span className="text-muted-foreground font-normal">
              (pick what applies)
            </span>
          </Label>
          <div
            role="group"
            aria-labelledby="budget-categories-label"
            className="flex gap-2 overflow-x-auto no-scrollbar"
            style={{
              maskImage:
                "linear-gradient(to right, transparent, black 16px, black calc(100% - 16px), transparent)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent, black 16px, black calc(100% - 16px), transparent)",
            }}
          >
            {BUDGET_CATEGORIES.map((cat) => {
              const selected = selectedBudgetCats.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleBudgetCat(cat.id)}
                  data-cy={`onboarding-budget-cat-${cat.id}`}
                  aria-pressed={selected}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2.5 rounded-md border cursor-pointer transition-colors shrink-0 min-w-[40%]",
                    selected
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-secondary/30 text-muted-foreground hover:border-primary/40",
                  )}
                >
                  <cat.icon className="h-4 w-4 shrink-0" />
                  <span
                    className={cn(
                      "text-xs truncate",
                      selected && "font-medium text-foreground",
                    )}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </div>
  );
}
