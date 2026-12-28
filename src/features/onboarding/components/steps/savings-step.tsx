import { ChevronsUpDown } from "lucide-react";
import { type CSSProperties, type PointerEvent, useRef } from "react";
import { useController, useFormContext } from "react-hook-form";

import { CutBack, CutButton, CutScreen } from "@/components/layout/cut-screen";
import { cn } from "@/lib/utils";
import { emWidth } from "@/utils/fit-text";

import { ONBOARDING_MESSAGES } from "../../constants";
import type { OnboardingFormData, StepProps } from "../../types";
import { formatWhole, roundStep } from "../../utils/money";
import { NEXT_PLACE } from "../question";

/** The cut is the slider: the higher it is, the more of the income goes to savings. */
export function SavingsStep({ onNext, onBack }: StepProps) {
  const { control, getValues } = useFormContext<OnboardingFormData>();
  const { field } = useController({ control, name: "monthlySavingsGoal" });
  const [income, currency] = getValues(["monthlyIncome", "selectedCurrency"]);
  const max = Number(income);
  const saved = Math.min(Number(field.value) || 0, max);
  const share = saved / max;
  const step = roundStep(max);

  const save = (amount: number) => {
    const rounded = Math.min(Math.round(amount / step) * step, max);
    field.onChange(rounded > 0 ? String(rounded) : "");
  };

  const toSave = formatWhole(saved, currency);
  const toSpend = formatWhole(max - saved, currency);

  return (
    <CutScreen
      screen="savings"
      tones={["blue", "pale"]}
      share={share}
      upper={
        <>
          <h1
            ref={focusOnce}
            tabIndex={-1}
            className="cut-rise absolute inset-x-28 top-66 text-[max(16px,--spacing(19))] leading-[1.2] font-semibold tracking-[-0.02em] outline-none wide:inset-x-72 wide:top-60 wide:text-[max(16px,--spacing(26))]"
          >
            {ONBOARDING_MESSAGES.savingsTitle(formatWhole(max, currency))}
          </h1>
          <Amount
            value={toSpend}
            caption={ONBOARDING_MESSAGES.toSpend}
            weight={1 - share}
            className="bottom-[calc(100%-var(--u1)+(--spacing(20)))] wide:bottom-[calc(100%-var(--u1)+(--spacing(26)))]"
          />
        </>
      }
      lower={
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onNext();
          }}
        >
          <CutBack onClick={onBack} data-cy="onboarding-back-button" />
          <Amount
            value={toSave}
            caption={ONBOARDING_MESSAGES.toSave}
            weight={Math.min(1, share * 1.6)}
            className="top-[calc(var(--l2)+(--spacing(16)))] [--i:2] wide:top-[calc(var(--l2)+(--spacing(10)))]"
          />
          <CutButton
            type="submit"
            className={cn(
              NEXT_PLACE,
              "bottom-[max(--spacing(24),env(safe-area-inset-bottom)+4px)] [--bh:max(44px,--spacing(58))] wide:bottom-36 wide:[--bh:max(48px,--spacing(64))]",
            )}
            data-cy="onboarding-next-button"
          >
            {saved ? ONBOARDING_MESSAGES.continue : ONBOARDING_MESSAGES.skip}
          </CutButton>
        </form>
      }
    >
      <Grip share={share} onShare={(next) => save(next * max)}>
        <input
          type="range"
          min={0}
          // The last step may go past the income; `save` stops there.
          max={Math.ceil(max / step) * step}
          step={step}
          value={saved}
          onChange={(event) => save(Number(event.target.value))}
          aria-label={ONBOARDING_MESSAGES.savingsLabel}
          aria-valuetext={`${toSave} ${ONBOARDING_MESSAGES.toSave}, ${toSpend} ${ONBOARDING_MESSAGES.toSpend}`}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
          data-cy="onboarding-savings-input"
        />
      </Grip>
    </CutScreen>
  );
}

const focusOnce = (title: HTMLElement | null) => title?.focus({ preventScroll: true });

interface AmountProps {
  value: string;
  caption: string;
  /** 0 to 1: the bigger part gets the bigger type. */
  weight: number;
  className: string;
}

function Amount({ value, caption, weight, className }: AmountProps) {
  const size = { "--size": 40 + 34 * weight, "--size-wide": 60 + 72 * weight, "--em": emWidth(value) } as CSSProperties;
  return (
    <p
      className={cn(
        "cut-rise absolute left-28 text-[max(14px,--spacing(18))] leading-[1.2] font-semibold wide:left-72 wide:text-[max(14px,--spacing(26))]",
        className,
      )}
    >
      <b
        style={size}
        className="block text-[min(--spacing(var(--size)),(100vw-56*var(--cut-u))/var(--em))] leading-none font-bold tracking-[-0.055em] whitespace-nowrap tabular-nums wide:text-[min(--spacing(var(--size-wide)),(100vw-584*var(--cut-u))/var(--em))]"
      >
        {value}
      </b>
      <span className="mt-4 block">{caption}</span>
    </p>
  );
}

/** The round handle in the middle of the cut. Its child is the real slider, for the keyboard and screen readers. */
function Grip({
  share,
  onShare,
  children,
}: {
  share: number;
  onShare: (share: number) => void;
  children: React.ReactNode;
}) {
  const drag = useRef<{ y: number; share: number; travel: number } | null>(null);

  const start = (event: PointerEvent<HTMLDivElement>) => {
    const style = getComputedStyle(event.currentTarget);
    // How far the cut travels from saving nothing to saving everything.
    const travel =
      window.innerHeight * (Number(style.getPropertyValue("--none")) - Number(style.getPropertyValue("--all")));
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, share, travel };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const { y, share: from, travel } = drag.current;
    onShare(Math.min(1, Math.max(0, from + (y - event.clientY) / travel)));
  };
  const stop = () => {
    drag.current = null;
  };

  return (
    <div
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      data-cy="onboarding-savings-grip"
      className="group cut-over cut-rise absolute top-(--cut-y) left-1/2 grid size-68 -translate-1/2 cursor-ns-resize touch-none place-items-center rounded-full bg-white text-[#0b1736] shadow-[0_0_0_--spacing(6)_var(--cut-gap)] outline-offset-[--spacing(8)] outline-(--cut-line) has-focus-visible:outline-3"
    >
      <ChevronsUpDown
        className="size-30 transition-transform duration-250 group-active:scale-y-125"
        strokeWidth={2.4}
        aria-hidden="true"
      />
      {children}
    </div>
  );
}
