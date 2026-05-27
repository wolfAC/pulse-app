export interface OnboardingFormData {
  name: string;
  email: string;
  pin: string;
  selectedCurrency: string;
  monthlyIncome: string;
  selectedBudgetCats: string[];
  monthlySavingsGoal: string;
  selectedGoals: string[];
}

export interface OnboardingFlowProps {
  onComplete: () => void;
}
