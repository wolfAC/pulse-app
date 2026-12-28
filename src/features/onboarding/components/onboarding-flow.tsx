"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { Toaster } from "@/components/ui/toaster";
import { toast } from "@/hooks/use-toast";
import { useUsers } from "@/lib/auth/useUsers";
import { cutAway } from "@/lib/cut-transition";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";
import { keys } from "@/lib/query/keys";
import { useAuth } from "@/providers/AuthProvider";
import { firebaseUserRepo } from "@/repositories/firebaseUserRepo";
import { userRepo } from "@/repositories/userRepo";

import { ONBOARDING_STEPS } from "../constants";
import { useStepHistory } from "../hooks/use-step-history";
import type { OnboardingFlowProps, OnboardingFormData } from "../types";
import { DoneStep } from "./steps/done-step";
import { GoalsStep } from "./steps/goals-step";
import { IncomeStep } from "./steps/income-step";
import { PinStep } from "./steps/pin-step";
import { SavingsStep } from "./steps/savings-step";
import { TextStep } from "./steps/text-step";

/** The second tap of a double tap belongs to the question that has just left. */
const DOUBLE_TAP_MS = 380;

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const router = useRouter();
  const updatePrefs = useUpdatePrefs();
  const queryClient = useQueryClient();
  const { user, currentEmail, setManualSession } = useAuth();
  const { users } = useUsers();
  const { at, next, back, rewind } = useStepHistory();
  const movedAt = useRef(0);
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<OnboardingFormData>({
    defaultValues: {
      name: "",
      email: "",
      pin: "",
      selectedCurrency: "INR",
      monthlyIncome: "",
      monthlySavingsGoal: "",
      selectedGoals: [],
    },
  });
  const { getValues, setValue, trigger } = form;

  // So that the dashboard is there by the time the last question is answered.
  useEffect(() => router.prefetch("/"), [router]);

  // Someone who signed in with Google but has no profile yet.
  useEffect(() => {
    if (!user || !currentEmail) return;
    setValue("email", currentEmail);
    if (user.name) setValue("name", user.name);
  }, [user, currentEmail, setValue]);

  const steps = ONBOARDING_STEPS.filter((step) => {
    // Google already told us the email, and without an income there is nothing to split.
    if (step === "email") return !user;
    if (step === "savings") return Number(getValues("monthlyIncome")) > 0;
    return true;
  });
  const step = steps[at];

  const handleNext = async () => {
    if (performance.now() - movedAt.current < DOUBLE_TAP_MS) return;
    if ((step === "name" || step === "email") && !(await trigger(step))) return;
    // The income may have been lowered or removed after the savings were set.
    if (step === "income" && Number(getValues("monthlySavingsGoal")) > Number(getValues("monthlyIncome"))) {
      setValue("monthlySavingsGoal", "");
    }
    movedAt.current = performance.now();
    next();
  };

  const handleBack = () => {
    if (at > 0) return back();
    cutAway("back");
    router.replace(users.length > 0 ? "/login" : "/welcome");
  };

  const handleStart = form.handleSubmit(async (data) => {
    setIsSaving(true);
    try {
      await updatePrefs.mutateAsync({ currency: data.selectedCurrency });

      const email = data.email.trim().toLowerCase();
      const profile = {
        name: data.name.trim(),
        selectedGoals: data.selectedGoals,
        monthlyIncome: data.monthlyIncome,
        monthlySavingsGoal: data.monthlySavingsGoal,
      };
      await userRepo.updateProfile(email, { ...profile, pin: data.pin });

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
          .syncProfile(user.id, { ...profile, email, selectedCurrency: data.selectedCurrency })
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

      cutAway();
      await rewind();
      onComplete();
    } catch (error) {
      console.error("Failed to complete onboarding:", error);
      toast({
        variant: "destructive",
        title: "Setup failed",
        description:
          "We couldn't finish setting up your profile. Please check your connection and try again.",
      });
      setIsSaving(false);
    }
  });

  // A Google account without a profile has no other way than through.
  const nav = { onNext: handleNext, onBack: at === 0 && user ? undefined : handleBack };

  return (
    <FormProvider {...form}>
      <p role="status" className="sr-only" data-cy="onboarding-progress">
        {step === "done" ? "Finished" : `Question ${at + 1} of ${steps.length - 1}`}
      </p>
      {(step === "name" || step === "email") && <TextStep key={step} step={step} {...nav} />}
      {step === "pin" && <PinStep {...nav} />}
      {step === "income" && <IncomeStep {...nav} />}
      {step === "savings" && <SavingsStep {...nav} />}
      {step === "goals" && <GoalsStep {...nav} />}
      {step === "done" && <DoneStep isLocal={!user} isSaving={isSaving} onStart={handleStart} />}
      <Toaster />
    </FormProvider>
  );
}
