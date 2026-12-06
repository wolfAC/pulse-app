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
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { currencies } from "@/features/finance/constants";
import { OnboardingFormData } from "../../types";
import { StepHeader } from "./step-header";

export function FinanceStep() {
  const { control } = useFormContext<OnboardingFormData>();
  const selectedCurrency = useWatch({ control, name: "selectedCurrency" });

  const currencySymbol =
    currencies
      .find((c) => c.value === selectedCurrency)
      ?.label.match(/\((.+)\)/)?.[1] ?? "₹";

  return (
    <div className={CARD_BODY_CLASS}>
      <StepHeader
        title={ONBOARDING_MESSAGES.financeTitle}
        description={ONBOARDING_MESSAGES.financeDesc}
      />

      <CardContent className="flex-1 flex flex-col gap-5 py-5 overflow-y-auto no-scrollbar">
        {/* Currency */}
        <div className="flex flex-col">
          <Label htmlFor="onboarding-currency" className="sr-only">
            Currency
          </Label>
          <Controller
            control={control}
            name="selectedCurrency"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                data-cy="onboarding-currency-select"
              >
                <SelectTrigger
                  id="onboarding-currency"
                  className="h-12! w-full px-4"
                >
                  {/* Placeholder-as-label: only shown while nothing is selected */}
                  <SelectValue placeholder="Currency" />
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex flex-col">
            <Label htmlFor="onboarding-income" className="sr-only">
              Monthly income (optional)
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
                    placeholder="Monthly income (optional)"
                    className="h-12 pl-8"
                  />
                )}
              />
            </div>
          </div>

          <div className="flex flex-col">
            <Label htmlFor="onboarding-savings" className="sr-only">
              Savings goal (optional)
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
                    placeholder="Savings goal (optional)"
                    className="h-12 pl-8"
                  />
                )}
              />
            </div>
          </div>
        </div>

      </CardContent>
    </div>
  );
}
