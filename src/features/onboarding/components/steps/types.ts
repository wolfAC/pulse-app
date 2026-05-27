import { Control, FieldErrors, UseFormSetValue, UseFormWatch } from "react-hook-form";
import { OnboardingFormData } from "../../types";

export interface StepProps {
  control: Control<OnboardingFormData>;
  setValue: UseFormSetValue<OnboardingFormData>;
  watch: UseFormWatch<OnboardingFormData>;
  errors: FieldErrors<OnboardingFormData>;
}
