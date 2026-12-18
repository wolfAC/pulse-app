"use client";

import { AuthCardBanner, AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { typedDb } from "@/db/dexie";
import { User } from "@/db/types";
import { ONBOARDING_STEPS } from "@/features/onboarding/constants";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";
import { firebaseUserRepo } from "@/repositories/firebaseUserRepo";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { keys } from "@/lib/query/keys";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { OnboardingFlowProps, OnboardingFormData } from "../types";
import { OnboardingProgress } from "./onboarding-progress";
import { FinanceStep } from "./steps/finance-step";
import { FinishStep } from "./steps/finish-step";
import { GoalsStep } from "./steps/goals-step";
import { ProfileStep } from "./steps/profile-step";

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const updatePrefs = useUpdatePrefs();
  const queryClient = useQueryClient();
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
        await updatePrefs.mutateAsync({ currency: data.selectedCurrency });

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

        // The dashboard decides "onboarding done" from the cached local-user lookup, which still
        // says "no user" until it is refreshed; without this it sends the person back here.
        // Reset (not just invalidate): the lookup isn't mounted on this page, so invalidation would
        // leave the cached "no user" in place and the dashboard would redirect before it refetches.
        await queryClient.resetQueries({ queryKey: keys.users.all });

        // A signed-in Google (Firebase) account already has its session, plan included. Replacing it
        // with a local session would reset the plan to free until the next sign-in.
        if (!user) await setManualSession(email);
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
      <AuthSplitLayout
        fullScreenMobile
        heroContent={
          <OnboardingProgress variant="hero" currentStep={currentStep} />
        }
      >
        <div className="w-full flex flex-col flex-1 min-h-0 lg:max-w-lg lg:max-h-215">
          <div className="relative w-full flex flex-col min-h-0 flex-1 overflow-hidden lg:rounded-3xl lg:border lg:border-white/15 lg:bg-card/90 dark:lg:bg-card/70 lg:backdrop-blur-xl lg:backdrop-saturate-150 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_24px_60px_-14px_rgba(0,0,0,0.55)]">
            <AuthCardBanner />
            <p aria-live="polite" className="sr-only">
              Step {currentStep} of {ONBOARDING_STEPS.length}: {currentStepTitle}
            </p>
            {/* Desktop: ring sits at the card's top-right, beside the title. Mobile shows it in the hero */}
            <OnboardingProgress
              variant="card"
              currentStep={currentStep}
              className="absolute right-6 top-[calc(30%+1.25rem)] z-10 max-lg:hidden"
            />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="flex-1 overflow-hidden min-h-0 flex flex-col"
            >
              {/* key remounts the step so the entrance animation replays */}
              <div
                key={currentStep}
                className="flex min-h-0 flex-1 flex-col animate-in fade-in-0 slide-in-from-right-4 duration-300 ease-ios"
              >
                {renderStep()}
              </div>

              <div className="border-t border-border/60 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pb-6 px-5 sm:px-6 shrink-0">
                <div className="flex gap-3">
                  {currentStep > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={handleBack}
                      data-cy="onboarding-back-button"
                      className="h-12 shrink-0 rounded-2xl px-5 text-base"
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                      Back
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    disabled={isNextDisabled}
                    data-cy="onboarding-next-button"
                    className="h-12 flex-1 rounded-2xl text-base font-semibold"
                  >
                    {currentStep === ONBOARDING_STEPS.length && isSubmitting ? (
                      <>
                        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Setting up...
                      </>
                    ) : currentStep === ONBOARDING_STEPS.length ? (
                      <>
                        Get Started
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    ) : currentStep === 3 &&
                      watch("selectedGoals")?.length === 0 ? (
                      <>
                        Skip
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Continue
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>

                {firstUser && (
                  <p className="text-sm text-center text-muted-foreground mt-4">
                    <span className="font-medium text-foreground">{firstUser.name}</span>{" "}
                    is already set up.{" "}
                    <Link href="/login" className="text-primary font-medium hover:underline">
                      Login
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
