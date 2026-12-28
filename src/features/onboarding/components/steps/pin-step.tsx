import { useEffect, useEffectEvent, useState } from "react";
import { useFormContext } from "react-hook-form";

import { CutBack, CutHint, CutScreen, CutTitle } from "@/components/layout/cut-screen";
import { PinPad } from "@/components/ui/pin-pad";

import { ONBOARDING_MESSAGES, PIN_LENGTH } from "../../constants";
import type { OnboardingFormData, StepProps } from "../../types";

/** Time to read the PIN once more before register moves on. */
const READ_MS = 700;

/** The PIN moves on by itself with the last digit, so coming back to it always starts a new one. */
export function PinStep({ onNext, onBack }: StepProps) {
  const { setValue } = useFormContext<OnboardingFormData>();
  const [pin, setPin] = useState("");

  const finish = useEffectEvent(() => {
    setValue("pin", pin);
    onNext();
  });
  useEffect(() => {
    if (pin.length < PIN_LENGTH) return;
    const timer = setTimeout(() => finish(), READ_MS);
    return () => clearTimeout(timer);
  }, [pin]);

  return (
    <CutScreen
      screen="pin"
      tones={["navy", "blue"]}
      line={{ at: pin.length / PIN_LENGTH }}
      upper={
        <>
          <CutTitle>
            Pick a <span className="whitespace-nowrap">6-digit</span> PIN
          </CutTitle>
          <CutHint id="pin-hint" lead={pin ? 32 : undefined}>
            {pin ? (
              <span className="text-[max(17px,--spacing(20))] font-semibold tracking-[0.14em] tabular-nums wide:text-[max(20px,--spacing(32))]">
                {pin}
              </span>
            ) : (
              ONBOARDING_MESSAGES.pinHint
            )}
          </CutHint>
        </>
      }
      lower={
        <>
          <CutBack onClick={onBack} data-cy="onboarding-back-button" />
          <PinPad
            id="onboarding-pin"
            label={ONBOARDING_MESSAGES.pinLabel}
            value={pin}
            onChange={setPin}
            length={PIN_LENGTH}
            describedBy="pin-hint"
            dataCy="onboarding-pin-input"
            className="cut-rise absolute inset-x-14 top-[calc(var(--l2)+(--spacing(4)))] bottom-[max(--spacing(24),env(safe-area-inset-bottom)+4px)] [--i:2] wide:right-72 wide:bottom-26 wide:left-auto wide:w-430"
          />
        </>
      }
    />
  );
}
