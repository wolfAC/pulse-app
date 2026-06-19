"use client";

import {
  AuthBrand,
  AuthSplitLayout,
} from "@/components/layout/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { typedDb } from "@/db/dexie";
import { User } from "@/db/types";
import { ONBOARDING_STEPS } from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { userRepo } from "@/repositories/userRepo";
import { firebaseUserRepo } from "@/repositories/firebaseUserRepo";
import { setCurrency } from "@/store/slices/app";
import { ArrowLeft, ArrowRight, CheckCircle2, UserCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { OnboardingFlowProps, OnboardingFormData } from "../types";
import { FinanceStep } from "./steps/finance-step";
import { FinishStep } from "./steps/finish-step";
import { GoalsStep } from "./steps/goals-step";
import { ProfileStep } from "./steps/profile-step";

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const dispatch = useDispatch();
  const router = useRouter();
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
          await firebaseUserRepo.syncProfile(user.id, {
            name: data.name.trim(),
            email: email,
            selectedGoals: data.selectedGoals,
            selectedCurrency: data.selectedCurrency,
            monthlyIncome: data.monthlyIncome,
            selectedBudgetCats: data.selectedBudgetCats,
            monthlySavingsGoal: data.monthlySavingsGoal,
          });
        }

        await setManualSession(email);
        onComplete();
      })();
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
      <AuthSplitLayout>
        <div className="w-full max-w-lg flex flex-col h-full max-h-215 min-h-0">
          {/* App brand — mobile only (desktop branding lives in the side panel) */}
          <div className="lg:hidden mb-4 shrink-0">
            <AuthBrand />
          </div>

          <Card className="w-full flex flex-col min-h-0 flex-1 overflow-hidden gap-0 py-0">
            {/* Progress stepper — lives inside the card so its footprint matches the login card */}
            <div className="px-6 pt-6 shrink-0">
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

            <div className="flex-1 overflow-hidden min-h-0 flex flex-col">
              {renderStep()}
            </div>

            <CardContent className="pt-4 pb-6 shrink-0">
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
                  type="button"
                  size="lg"
                  onClick={handleNext}
                  disabled={isNextDisabled}
                  data-cy="onboarding-next-button"
                  className={cn(
                    "h-12 text-base",
                    currentStep === 1 ? "w-full" : "flex-1",
                  )}
                >
                  {currentStep === ONBOARDING_STEPS.length ? (
                    <>
                      Dashboard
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
                <Button
                  type="button"
                  variant="outline"
                  className="w-full  h-12 text-base justify-between mt-6"
                  onClick={() => router.push("/login")}
                >
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <UserCircle className="size-4 shrink-0" />
                    <span className="text-sm truncate">
                      <span className="font-medium text-foreground">
                        {firstUser.name}
                      </span>{" "}
                      is already set up
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-primary text-sm font-medium shrink-0">
                    Sign in <ArrowRight className="size-3.5" />
                  </div>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthSplitLayout>
    </FormProvider>
  );
}
