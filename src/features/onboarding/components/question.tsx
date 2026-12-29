import type { CSSProperties, ReactNode } from "react";

import {
  CutBack,
  CutButton,
  CutHint,
  CutScreen,
  CutTitle,
  type CutTone,
} from "@/components/layout/cut-screen";
import { cn } from "@/lib/utils";

import { ONBOARDING_MESSAGES } from "../constants";
import type { StepProps } from "../types";

/** The two plates of each question, and how far the line has come. */
const LOOK = {
  name: { tones: ["pale", "navy"], line: 1 / 8 },
  email: { tones: ["blue", "pale"], line: 2 / 8 },
  income: { tones: ["pale", "navy"], line: 4 / 8 },
  goals: { tones: ["navy", "pale"], line: 6 / 8 },
} satisfies Record<string, { tones: [CutTone, CutTone]; line: number }>;

/** Place of the main button on a question's lower plate. */
export const NEXT_PLACE =
  "cut-rise absolute inset-x-28 bottom-[max(--spacing(36),env(safe-area-inset-bottom)+4px)] w-auto [--i:6] wide:right-72 wide:left-auto wide:bottom-60 wide:w-400";

interface QuestionProps extends StepProps {
  step: keyof typeof LOOK;
  title: string;
  titleSize?: { phone: number; wide: number };
  /** For a question without a field to start in. */
  focusTitle?: boolean;
  hint: string;
  error?: string;
  /** The answer is good enough to go on. */
  ready?: boolean;
  label?: string;
  children: ReactNode;
}

/** One question of register: title and hint on the upper plate, the answer and Continue on the lower one. */
export function Question({
  step,
  title,
  titleSize,
  focusTitle,
  hint,
  error,
  ready,
  label = ONBOARDING_MESSAGES.continue,
  onNext,
  onBack,
  children,
}: QuestionProps) {
  const { tones, line } = LOOK[step];
  return (
    <CutScreen
      screen={step}
      tones={tones}
      line={{ at: line, from: line - 1 / 8 }}
      upper={
        <>
          <CutTitle id={`${step}-title`} size={titleSize} autoFocus={focusTitle}>
            {title}
          </CutTitle>
          <CutHint id={`${step}-hint`} error={error} errorCy={`onboarding-${step}-error`}>
            {hint}
          </CutHint>
        </>
      }
      lower={
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onNext();
          }}
        >
          {onBack && <CutBack onClick={onBack} data-cy="onboarding-back-button" />}
          {children}
          <CutButton type="submit" ready={ready} className={NEXT_PLACE} data-cy="onboarding-next-button">
            {label}
          </CutButton>
        </form>
      }
    />
  );
}

/**
 * Holds one very large field. The type shrinks as the answer gets longer, so it always fits: `em` is its width in
 * ems (`emWidth`), and the sizes are in app/globals.css (`.cut-fit`). A field the browser can fill in also passes its
 * `text` and `placeholder`, which stand in for the browser's own preview of a suggestion.
 */
export function BigField({
  em,
  className,
  text,
  placeholder,
  children,
}: {
  em: number;
  className: string;
  text?: string;
  placeholder?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-text={text || placeholder}
      data-empty={text ? undefined : ""}
      className={cn(
        "cut-fit cut-rise absolute inset-x-28 top-[calc(var(--l2)+(--spacing(34)))] font-bold tracking-[-0.04em] [--i:2] wide:inset-x-72 wide:top-[calc(var(--l2)+(--spacing(30)))]",
        className,
      )}
      // A little more, for the caret.
      style={{ "--cut-em": em + 0.12 } as CSSProperties}
    >
      {children}
    </div>
  );
}
