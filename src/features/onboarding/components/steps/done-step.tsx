import type { CSSProperties } from "react";
import { useFormContext } from "react-hook-form";

import { CutButton, CutScreen, CutSpinner } from "@/components/layout/cut-screen";
import { fitTitle } from "@/utils/fit-text";

import { ONBOARDING_MESSAGES } from "../../constants";
import type { OnboardingFormData } from "../../types";
import { formatWhole } from "../../utils/money";

interface DoneStepProps {
  /** The profile exists only on this device, not in a Google account. */
  isLocal: boolean;
  isSaving: boolean;
  onStart: () => void;
}

/** The end of register: the plates close into the logo, with a word on what was set up. */
export function DoneStep({ isLocal, isSaving, onStart }: DoneStepProps) {
  const { getValues } = useFormContext<OnboardingFormData>();
  const { name, monthlyIncome, monthlySavingsGoal, selectedCurrency, selectedGoals } = getValues();
  const income = Number(monthlyIncome);
  const goals = selectedGoals.length;

  const title = ONBOARDING_MESSAGES.doneTitle(name.trim());
  const summary = [
    income > 0 &&
      `${formatWhole(income, selectedCurrency)} in, ${formatWhole(Number(monthlySavingsGoal), selectedCurrency)} saved.`,
    goals > 0 && `${goals} ${goals === 1 ? "area" : "areas"} to improve.`,
    isLocal && ONBOARDING_MESSAGES.donePrivacy,
  ].filter(Boolean);

  const size = {
    "--size": fitTitle(title, { max: 42, width: 334, lines: 2 }),
    "--size-wide": fitTitle(title, { max: 72, width: 1136, lines: 1 }),
  } as CSSProperties;

  return (
    <CutScreen screen="done" tones={["cover", "blue"]}>
      <div className="cut-over absolute inset-x-28 top-[calc(var(--cut-y)+var(--cut-r)+(--spacing(56)))] bottom-[max(--spacing(36),env(safe-area-inset-bottom)+4px)] flex flex-col items-center text-center text-[#0b1736] wide:inset-x-72 wide:top-[calc(var(--cut-y)+var(--cut-r)+(--spacing(46)))] wide:bottom-60 dark:text-white">
        <h1
          style={size}
          className="cut-rise text-[length:--spacing(var(--size))] leading-[1.02] font-bold tracking-[-0.045em] text-balance wide:text-[length:--spacing(var(--size-wide))]"
        >
          {title}
        </h1>
        <p className="cut-rise mt-14 text-[max(14px,--spacing(18))] leading-[1.4] text-balance opacity-70 [--i:2.4] wide:max-w-760 wide:text-[max(14px,--spacing(22))]">
          {summary.join(" ")}
        </p>
        <CutButton
          autoFocus
          onClick={onStart}
          disabled={isSaving}
          icon={isSaving ? <CutSpinner /> : undefined}
          className="cut-rise mt-auto [--fill:var(--cut-blue)] [--i:4.8] [--on:#fff] wide:w-400"
          data-cy="onboarding-next-button"
        >
          {isSaving ? ONBOARDING_MESSAGES.saving : ONBOARDING_MESSAGES.start}
        </CutButton>
      </div>
    </CutScreen>
  );
}
