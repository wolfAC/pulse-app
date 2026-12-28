import { ChevronDown } from "lucide-react";
import { useController, useFormContext } from "react-hook-form";

import { CurrencyInput } from "@/components/ui/currency-input";
import { currencies } from "@/features/finance/constants";
import { emWidth } from "@/utils/fit-text";

import { ONBOARDING_MESSAGES } from "../../constants";
import type { OnboardingFormData, StepProps } from "../../types";
import { currencySymbol, moneyLocale } from "../../utils/money";
import { BigField, Question } from "../question";

export function IncomeStep(nav: StepProps) {
  const { control } = useFormContext<OnboardingFormData>();
  const { field: income } = useController({ control, name: "monthlyIncome" });
  const { field: currency } = useController({ control, name: "selectedCurrency" });

  const symbol = currencySymbol(currency.value);
  const locale = moneyLocale(currency.value);
  const amount = Number(income.value) || 0;

  return (
    <Question
      step="income"
      title={ONBOARDING_MESSAGES.incomeTitle}
      hint={ONBOARDING_MESSAGES.incomeHint}
      label={amount ? ONBOARDING_MESSAGES.continue : ONBOARDING_MESSAGES.skip}
      {...nav}
    >
      <BigField
        // The symbol is a little smaller than the amount.
        em={emWidth(symbol) * 0.8 + emWidth(amount.toLocaleString(locale)) + 0.12}
        className="flex items-baseline [--around:56] [--below:146] [--most:118] wide:[--around:640] wide:[--below:46] wide:[--most:230]"
      >
        <label className="relative mr-[0.1em] shrink-0 cursor-pointer rounded-sm text-[0.8em] has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2">
          {symbol}
          <ChevronDown
            className="absolute bottom-[-0.02em] left-1/2 size-[0.3em] -translate-x-1/2"
            strokeWidth={3.4}
            aria-hidden="true"
          />
          <select
            {...currency}
            aria-label={ONBOARDING_MESSAGES.currency}
            className="absolute inset-0 size-full cursor-pointer text-base tracking-normal opacity-0"
            data-cy="onboarding-currency-select"
          >
            {currencies.map(({ value, label }) => (
              <option key={value} value={value} className="bg-white text-[#0b1736]">
                {label}
              </option>
            ))}
          </select>
        </label>
        <CurrencyInput
          hideSymbol
          value={amount}
          onValueChange={(value) => income.onChange(value ? String(value) : "")}
          currency={currency.value}
          locale={locale}
          autoFocus
          autoComplete="off"
          enterKeyHint="next"
          inputMode="numeric"
          maxLength={15}
          placeholder="0"
          aria-labelledby="income-title"
          aria-describedby="income-hint"
          data-cy="onboarding-income-input"
        />
      </BigField>
    </Question>
  );
}
