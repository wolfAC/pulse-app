"use client";

import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { typedDb } from "@/db/dexie";
import { User } from "@/db/types";
import { ONBOARDING_STEPS } from "@/features/onboarding/constants";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";
import { firebaseUserRepo } from "@/repositories/firebaseUserRepo";
import { setCurrency } from "@/store/slices/app";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { OnboardingFlowProps, OnboardingFormData } from "../types";
import { FinanceStep } from "./steps/finance-step";
import { FinishStep } from "./steps/finish-step";
import { GoalsStep } from "./steps/goals-step";
import { ProfileStep } from "./steps/profile-step";

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const dispatch = useDispatch();
  const { user, currentEmail, setManualSession } = useAuth();

  const [firstUser, setFirstUser] = useState<User | null>(null);

  useEffect(() => {
    async function checkFirstUser() {
      const users = await typedDb.users.toArray();
      if (users.length > 0) {
        setFirstUser(users[0]);
      }
    }
    checkFirstUser();
  }, []);

  const [currentStep, setCurrentStep] = useState(1);
  const stepHeadingRef = useRef<HTMLDivElement>(null);
  const currentStepTitle =
    ONBOARDING_STEPS.find((step) => step.id === currentStep)?.title ?? "";

  // Move focus to the new step's heading on every transition so keyboard
  // and screen-reader users get a clear, programmatic cue that the step
  // changed, instead of focus staying on the now-stale Continue/Back button.
  useEffect(() => {
    const heading = stepHeadingRef.current?.querySelector<HTMLElement>(
      '[data-slot="card-title"]',
    );
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
  }, [currentStep]);

  const methods = useForm<OnboardingFormData>({
    defaultValues: {
      name: "",
      email: "",
      pin: "",
      selectedCurrency: "INR",
      monthlyIncome: "",
      selectedBudgetCats: [],
      monthlySavingsGoal: "",
      selectedGoals: [],
    },
    mode: "onChange",
  });

  useEffect(() => {
    if (user && currentEmail) {
      methods.setValue("email", currentEmail);
      if (user.name) {
        methods.setValue("name", user.name);
      }
    }
  }, [user, currentEmail, methods]);

  const { handleSubmit, watch, trigger } = methods;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [nameVal, emailVal, pinVal] = watch(["name", "email", "pin"]);
  const isProfileStepValid =
    (nameVal?.trim().length ?? 0) >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal?.trim() ?? "") &&
    (pinVal?.length ?? 0) === 6;

  const isNextDisabled =
    (currentStep === 1 && !isProfileStepValid) ||
    (currentStep === ONBOARDING_STEPS.length && isSubmitting);

  const validateProfileStep = async () => {
    return await trigger(["name", "email", "pin"]);
  };

  const handleNext = async () => {
    if (currentStep === 1 && !(await validateProfileStep())) return;
    if (currentStep < ONBOARDING_STEPS.length) {
      setCurrentStep(currentStep + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      await handleSubmit(async (data) => {
        dispatch(setCurrency(data.selectedCurrency));

        const email = data.email.trim().toLowerCase();
        await userRepo.updateProfile(email, {
          name: data.name.trim(),
          pin: data.pin,
          selectedGoals: data.selectedGoals,
        });

        if (user) {
          // Best-effort and non-blocking: the app works fully offline, so a
          // slow or failed remote sync must never delay (or block) local
          // onboarding completion. Fire-and-forget with its own catch rather
          // than awaiting — the Firestore SDK can retry a blocked/failing
          // request for a long time before settling, and awaiting it here
          // would stall setManualSession/onComplete for just as long. Any
          // toast this raises after navigation is picked up by whichever
          // Toaster is mounted at the time (this page's, or the app's).
          firebaseUserRepo
            .syncProfile(user.id, {
              name: data.name.trim(),
              email: email,
              selectedGoals: data.selectedGoals,
              selectedCurrency: data.selectedCurrency,
              monthlyIncome: data.monthlyIncome,
              selectedBudgetCats: data.selectedBudgetCats,
              monthlySavingsGoal: data.monthlySavingsGoal,
            })
            .catch((syncError) => {
              console.error("Failed to sync profile to the cloud:", syncError);
              toast({
                variant: "destructive",
                title: "Cloud sync failed",
                description:
                  "Your profile was saved on this device, but syncing it to the cloud failed. We'll retry the next time you're online.",
              });
            });
        }

        await setManualSession(email);
        onComplete();
      })();
    } catch (error) {
      console.error("Failed to complete onboarding:", error);
      toast({
        variant: "destructive",
        title: "Setup failed",
        description:
          "We couldn't finish setting up your profile. Please check your connection and try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <ProfileStep isEmailDisabled={!!user} />;
      case 2:
        return <FinanceStep />;
      case 3:
        return <GoalsStep />;
      case 4:
        return <FinishStep />;
      default:
        return null;
    }
  };

  return (
    <FormProvider {...methods}>
      <AuthSplitLayout fullScreenMobile>
        <div className="w-full flex flex-col flex-1 min-h-0 lg:max-w-lg lg:max-h-215">
          <div className="w-full flex flex-col min-h-0 flex-1 overflow-hidden lg:rounded-xl lg:border lg:bg-card lg:shadow-sm">
            {/* Progress stepper */}
            <div className="px-4 sm:px-6 pt-4 sm:pt-6 shrink-0">
              <p
                className="text-xs font-medium text-muted-foreground mb-3 sm:hidden"
                aria-hidden="true"
              >
                Step {currentStep} of {ONBOARDING_STEPS.length} — {currentStepTitle}
              </p>
              <p aria-live="polite" className="sr-only">
                Step {currentStep} of {ONBOARDING_STEPS.length}: {currentStepTitle}
              </p>
              <div className="flex items-start justify-between">
              {ONBOARDING_STEPS.map((step, index) => (
                <div
                  key={step.id}
                  className="flex items-start flex-1 last:flex-none"
                >
                  <div className="flex flex-col items-center shrink-0">
                    <div
                      className={cn(
                        "w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300",
                        currentStep > step.id
                          ? "bg-primary text-primary-foreground"
                          : currentStep === step.id
                            ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                            : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {currentStep > step.id ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        step.id
                      )}
                    </div>

                    <span
                      className={cn(
                        "text-[10px] mt-1.5 hidden sm:block text-center",
                        currentStep >= step.id
                          ? "text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {step.title}
                    </span>
                  </div>

                  {index < ONBOARDING_STEPS.length - 1 && (
                    <div className="flex-1 pt-4.5 px-2">
                      <div
                        className={cn(
                          "h-0.5 w-full transition-colors duration-300",
                          currentStep > step.id ? "bg-primary" : "bg-secondary",
                        )}
                      />
                    </div>
                  )}
                </div>
              ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="flex-1 overflow-hidden min-h-0 flex flex-col"
            >
              {renderStep()}

              <div className="pt-4 pb-6 px-4 sm:px-6 shrink-0">
                <div className="flex gap-3">
                  {currentStep > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={handleBack}
                      data-cy="onboarding-back-button"
                      className="flex-1 h-12 text-base"
                    >
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    disabled={isNextDisabled}
                    data-cy="onboarding-next-button"
                    className={cn(
                      "h-12 text-base",
                      currentStep === 1 ? "w-full" : "flex-1",
                    )}
                  >
                    {currentStep === ONBOARDING_STEPS.length && isSubmitting ? (
                      <>
                        <span className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Setting up...
                      </>
                    ) : currentStep === ONBOARDING_STEPS.length ? (
                      <>
                        Get Started
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </>
                    ) : currentStep === 3 &&
                      watch("selectedGoals")?.length === 0 ? (
                      <>
                        Skip
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </>
                    ) : (
                      <>
                        Continue
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </>
                    )}
                  </Button>
                </div>

                {firstUser && (
                  <p className="text-sm text-center text-muted-foreground mt-4">
                    <span className="font-medium text-foreground">{firstUser.name}</span>{" "}
                    is already set up.{" "}
                    <Link href="/login" className="text-primary font-medium hover:underline">
                      Sign in
                    </Link>
                  </p>
                )}
              </div>
            </form>
          </div>
        </div>
      </AuthSplitLayout>
      <Toaster />
    </FormProvider>
  );
}
