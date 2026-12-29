import type { ComponentProps } from "react";
import { useController, useFormContext } from "react-hook-form";

import { emWidth } from "@/utils/fit-text";

import { ONBOARDING_CHECKS, ONBOARDING_MESSAGES } from "../../constants";
import type { OnboardingFormData, StepProps } from "../../types";
import { BigField, Question } from "../question";

interface TextQuestion {
  title: string;
  hint: string;
  placeholder: string;
  input: ComponentProps<"input">;
  /** What is taken beside the type and below it, and its largest size (see `.cut-fit` in app/globals.css). */
  fit: string;
}

const TEXT: Record<"name" | "email", TextQuestion> = {
  name: {
    title: ONBOARDING_MESSAGES.nameTitle,
    hint: ONBOARDING_MESSAGES.nameHint,
    placeholder: ONBOARDING_MESSAGES.namePlaceholder,
    input: { type: "text", autoComplete: "name", autoCapitalize: "words" },
    fit: "[--around:56] [--below:146] [--most:150] wide:[--around:640] wide:[--below:46] wide:[--most:250]",
  },
  email: {
    title: ONBOARDING_MESSAGES.emailTitle,
    hint: ONBOARDING_MESSAGES.emailHint,
    placeholder: ONBOARDING_MESSAGES.emailPlaceholder,
    input: { type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none" },
    fit: "[--around:56] [--below:146] [--most:60] wide:[--around:290] wide:[--below:176] wide:[--most:132]",
  },
};

/** Name and email: one line of text each. */
export function TextStep({ step, ...nav }: StepProps & { step: keyof typeof TEXT }) {
  const { title, hint, placeholder, input, fit } = TEXT[step];
  const { control, clearErrors } = useFormContext<OnboardingFormData>();
  const { field, fieldState } = useController({ control, name: step, rules: { validate: ONBOARDING_CHECKS[step] } });

  return (
    <Question
      step={step}
      title={title}
      hint={hint}
      error={fieldState.error?.message}
      ready={ONBOARDING_CHECKS[step](field.value) === true}
      {...nav}
    >
      <BigField em={emWidth(field.value || placeholder)} className={fit} text={field.value} placeholder={placeholder}>
        <input
          {...input}
          {...field}
          onChange={(event) => {
            field.onChange(event);
            clearErrors(step);
          }}
          autoFocus
          spellCheck={false}
          enterKeyHint="next"
          placeholder={placeholder}
          aria-labelledby={`${step}-title`}
          aria-describedby={`${step}-hint`}
          aria-invalid={!!fieldState.error}
          data-cy={`onboarding-${step}-input`}
        />
      </BigField>
    </Question>
  );
}
