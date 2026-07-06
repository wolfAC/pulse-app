"use client";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  CARD_BODY_CLASS,
  ONBOARDING_MESSAGES,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { Controller, useFormContext } from "react-hook-form";
import { OnboardingFormData } from "../../types";
import { User } from "lucide-react";

export function ProfileStep({
  isEmailDisabled,
}: {
  isEmailDisabled?: boolean;
}) {
  const {
    control,
    setValue,
    formState: { errors },
  } = useFormContext<OnboardingFormData>();

  const handlePinChange = (value: string) => {
    setValue("pin", value.replace(/\D/g, "").slice(0, 6), { shouldValidate: true });
  };

  return (
    <div className={cn(CARD_BODY_CLASS, "overflow-y-auto no-scrollbar")}>
      <CardHeader className="text-center space-y-3 pb-2 pt-6">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <User className="h-8 w-8 text-primary" />
        </div>
        <div className="space-y-1">
          <CardTitle className="text-xl">
            {ONBOARDING_MESSAGES.profileTitle}
          </CardTitle>
          <CardDescription>{ONBOARDING_MESSAGES.profileDesc}</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col space-y-4 py-4">
        {/* Name */}
        <div className="space-y-1.5">
          <Label htmlFor="name">Your Name</Label>
          <Controller
            control={control}
            name="name"
            rules={{
              required: ONBOARDING_MESSAGES.nameRequired,
              minLength: {
                value: 2,
                message: "Name must be at least 2 characters",
              },
            }}
            render={({ field }) => (
              <div className="space-y-1">
                <Input
                  {...field}
                  id="name"
                  data-cy="onboarding-name-input"
                  placeholder="Enter your name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  className={cn(
                    "h-11",
                    errors.name &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
                {errors.name ? (
                  <p
                    id="name-error"
                    role="alert"
                    className="text-xs text-destructive"
                    data-cy="onboarding-name-error"
                  >
                    {errors.name.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {ONBOARDING_MESSAGES.profileNameHint}
                  </p>
                )}
              </div>
            )}
          />
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email Address</Label>
          <Controller
            control={control}
            name="email"
            rules={{
              required: ONBOARDING_MESSAGES.emailRequired,
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: ONBOARDING_MESSAGES.emailInvalid,
              },
            }}
            render={({ field }) => (
              <div className="space-y-1">
                <Input
                  {...field}
                  id="email"
                  data-cy="onboarding-email-input"
                  type="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  disabled={isEmailDisabled}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={cn(
                    "h-11",
                    errors.email &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
                {errors.email ? (
                  <p
                    id="email-error"
                    role="alert"
                    className="text-xs text-destructive"
                    data-cy="onboarding-email-error"
                  >
                    {errors.email.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {isEmailDisabled
                      ? ONBOARDING_MESSAGES.profileEmailDisabledHint
                      : ONBOARDING_MESSAGES.profileEmailHint}
                  </p>
                )}
              </div>
            )}
          />
        </div>

        {/* PIN */}
        <div className="space-y-1.5">
          <Label htmlFor="pin">6-Digit PIN</Label>
          <Controller
            control={control}
            name="pin"
            rules={{
              required: ONBOARDING_MESSAGES.pinRequired,
              minLength: { value: 6, message: ONBOARDING_MESSAGES.pinRequired },
              maxLength: { value: 6, message: ONBOARDING_MESSAGES.pinRequired },
              pattern: {
                value: /^\d+$/,
                message: ONBOARDING_MESSAGES.pinNumericOnly,
              },
            }}
            render={({ field }) => (
              <div className="space-y-1">
                <InputOTP
                  id="pin"
                  maxLength={6}
                  value={field.value}
                  onChange={handlePinChange}
                  data-cy="onboarding-pin-input"
                  containerClassName="w-full h-11"
                  aria-invalid={!!errors.pin}
                  aria-describedby={errors.pin ? "pin-error" : undefined}
                >
                  <InputOTPGroup className="w-full h-full">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <InputOTPSlot
                        key={i}
                        index={i}
                        className={cn(
                          "flex-1 h-full text-base font-bold",
                          errors.pin && "border-destructive",
                        )}
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                {errors.pin ? (
                  <p
                    id="pin-error"
                    role="alert"
                    className="text-xs text-destructive"
                    data-cy="onboarding-pin-error"
                  >
                    {errors.pin.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {ONBOARDING_MESSAGES.profilePinHint}
                  </p>
                )}
              </div>
            )}
          />
        </div>
      </CardContent>
    </div>
  );
}
