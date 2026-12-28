export interface OnboardingFormData {
  name: string;
  email: string;
  pin: string;
  selectedCurrency: string;
  monthlyIncome: string;
  monthlySavingsGoal: string;
  selectedGoals: string[];
}

export interface OnboardingFlowProps {
  onComplete: () => void;
}

/** What every question of register gets. Its answer lives in the form (`useFormContext`). */
export interface StepProps {
  onNext: () => void;
  /** Left out where there is nothing to go back to. */
  onBack?: () => void;
}
