"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { currencies } from "@/features/finance/types";
import {
  CARD_BODY_CLASS,
  BUDGET_CATEGORIES,
  GOAL_PRESETS,
  ONBOARDING_FEATURES,
  ONBOARDING_MESSAGES,
  ONBOARDING_STEPS,
} from "@/features/onboarding/constants";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/index";
import { setCurrency } from "@/store/slices/app";
import { login, registerUser } from "@/store/slices/auth";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  DollarSign,
  Mail,
  ShieldCheck,
  Target,
  User,
  UserCircle,
  Wallet,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Controller, useForm } from "react-hook-form";
import { OnboardingFormData } from "../types";

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const dispatch = useDispatch();
  const router = useRouter();

  const users = useSelector((state: RootState) => state.auth.users);
  const registeredEmails = Object.keys(users);
  const firstUser =
    registeredEmails.length > 0 ? users[registeredEmails[0]] : null;

  const [currentStep, setCurrentStep] = useState(1);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm<OnboardingFormData>({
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

  const validateStep2 = async () => {
    return await trigger(["name", "email", "pin"]);
  };

  const handleNext = async () => {
    if (currentStep === 2 && !(await validateStep2())) return;
    if (currentStep < ONBOARDING_STEPS.length) {
      setCurrentStep(currentStep + 1);
      return;
    }

    handleSubmit((data) => {
      dispatch(setCurrency(data.selectedCurrency));
      dispatch(
        registerUser({
          email: data.email.trim().toLowerCase(),
          name: data.name.trim(),
          pin: data.pin,
          selectedGoals: data.selectedGoals,
        }),
      );
      dispatch(login({ email: data.email.trim().toLowerCase() }));
      onComplete();
    })();
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const toggleGoal = (id: string) => {
    const current = watch("selectedGoals") ?? [];
    setValue(
      "selectedGoals",
      current.includes(id) ? current.filter((g) => g !== id) : [...current, id],
    );
  };

  const toggleBudgetCat = (id: string) => {
    const current = watch("selectedBudgetCats") ?? [];
    setValue(
      "selectedBudgetCats",
      current.includes(id) ? current.filter((c) => c !== id) : [...current, id],
    );
  };

  const handlePinChange = (value: string) => {
    setValue("pin", value.replace(/\D/g, "").slice(0, 6));
  };

  const selectedCurrency = watch("selectedCurrency");
  const currencySymbol =
    currencies
      .find((c) => c.value === selectedCurrency)
      ?.label.match(/\((.+)\)/)?.[1] ?? "₹";

  return (
    <div className="min-h-screen w-full bg-background flex flex-col items-center justify-center p-4">
      {/* Progress stepper */}
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-2xl mb-8">
        <div className="flex items-center justify-between">
          {ONBOARDING_STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div className="flex flex-col items-center">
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
                    "text-[10px] mt-1.5 hidden sm:block",
                    currentStep >= step.id
                      ? "text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {step.title}
                </span>
              </div>
              {index < ONBOARDING_STEPS.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 w-8 sm:w-12 mx-1.5 transition-colors duration-300",
                    currentStep > step.id ? "bg-primary" : "bg-secondary",
                  )}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <Card className="w-full max-w-md sm:max-w-lg lg:max-w-2xl flex flex-col">
        {/* ── Step 1: Welcome ─────────────────────────────────────────────── */}
        {currentStep === 1 && (
          <div className={CARD_BODY_CLASS}>
            <CardHeader className="text-center space-y-2 pb-2 pt-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Zap className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-2xl sm:text-3xl">
                {ONBOARDING_MESSAGES.welcomeTitle}
              </CardTitle>
              <CardDescription className="text-sm">
                {ONBOARDING_MESSAGES.welcomeDesc}
              </CardDescription>
              <div className="flex items-center justify-center gap-1.5 mt-1 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 w-fit mx-auto">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {ONBOARDING_MESSAGES.welcomeBanner}
                </span>
              </div>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto pt-3 pb-2">
              <p className="text-xs text-muted-foreground text-center mb-3">
                {ONBOARDING_MESSAGES.welcomeIntro}
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {ONBOARDING_FEATURES.map(({ icon, title, description }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/40"
                  >
                    <div className="mt-0.5 shrink-0">{icon}</div>
                    <div>
                      <p className="text-sm font-medium leading-tight">
                        {title}
                      </p>
                      <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                        {description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </div>
        )}

        {/* ── Step 2: Profile ──────────────────────────────────────────────── */}
        {currentStep === 2 && (
          <div className={CARD_BODY_CLASS}>
            <CardHeader className="text-center space-y-3 pb-2 pt-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="h-8 w-8 text-primary" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-xl">
                  {ONBOARDING_MESSAGES.profileTitle}
                </CardTitle>
                <CardDescription>
                  {ONBOARDING_MESSAGES.profileDesc}
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col justify-center space-y-4 py-4">
              <div className="space-y-1.5">
                <label htmlFor="name" className="text-sm font-medium">
                  Your Name
                </label>
                <Controller
                  control={control}
                  name="name"
                  rules={{ required: ONBOARDING_MESSAGES.nameRequired }}
                  render={({ field }) => (
                    <Input
                      {...field}
                      id="name"
                      data-cy="onboarding-name-input"
                      placeholder="Enter your name"
                      className={cn(
                        "h-11",
                        errors.name &&
                          "border-destructive focus-visible:ring-destructive",
                      )}
                    />
                  )}
                />
                {errors.name && (
                  <p
                    className="text-xs text-destructive"
                    data-cy="onboarding-name-error"
                  >
                    {errors.name.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {ONBOARDING_MESSAGES.profileNameHint}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-medium">
                  Email Address
                </label>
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
                    <Input
                      {...field}
                      id="email"
                      type="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      className={cn(
                        "h-11",
                        errors.email &&
                          "border-destructive focus-visible:ring-destructive",
                      )}
                    />
                  )}
                />
                {errors.email && (
                  <p
                    className="text-xs text-destructive"
                    data-cy="onboarding-email-error"
                  >
                    {errors.email.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {ONBOARDING_MESSAGES.profileEmailHint}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">6-Digit PIN</label>
                <Controller
                  control={control}
                  name="pin"
                  rules={{
                    required: ONBOARDING_MESSAGES.pinRequired,
                    minLength: {
                      value: 6,
                      message: ONBOARDING_MESSAGES.pinRequired,
                    },
                    maxLength: {
                      value: 6,
                      message: ONBOARDING_MESSAGES.pinRequired,
                    },
                    pattern: {
                      value: /^\d+$/,
                      message: ONBOARDING_MESSAGES.pinNumericOnly,
                    },
                  }}
                  render={({ field }) => (
                    <InputOTP
                      maxLength={6}
                      value={field.value}
                      onChange={handlePinChange}
                      data-cy="onboarding-pin-input"
                    >
                      <InputOTPGroup>
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <InputOTPSlot
                            key={i}
                            index={i}
                            className={cn(
                              "h-11 w-11 text-base font-bold",
                              errors.pin && "border-destructive",
                            )}
                          />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                  )}
                />
                {errors.pin ? (
                  <p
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
            </CardContent>
          </div>
        )}

        {/* ── Step 3: Finance setup ────────────────────────────────────────── */}
        {currentStep === 3 && (
          <div className={CARD_BODY_CLASS}>
            <CardHeader className="text-center space-y-3 pb-2 pt-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <DollarSign className="h-8 w-8 text-emerald-500" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-xl">
                  {ONBOARDING_MESSAGES.financeTitle}
                </CardTitle>
                <CardDescription>
                  {ONBOARDING_MESSAGES.financeDesc}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-start space-y-4 py-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Currency</label>
                <Controller
                  control={control}
                  name="selectedCurrency"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      data-cy="onboarding-currency-select"
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {currencies.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Monthly Income{" "}
                  <span className="text-muted-foreground font-normal">
                    (optional)
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {currencySymbol}
                  </span>
                  <Controller
                    control={control}
                    name="monthlyIncome"
                    render={({ field }) => (
                      <Input
                        {...field}
                        data-cy="onboarding-income-input"
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className="h-11 pl-8"
                      />
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">
                  Monthly Savings Goal{" "}
                  <span className="text-muted-foreground font-normal">
                    (optional)
                  </span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {currencySymbol}
                  </span>
                  <Controller
                    control={control}
                    name="monthlySavingsGoal"
                    render={({ field }) => (
                      <Input
                        {...field}
                        data-cy="onboarding-savings-input"
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        className="h-11 pl-8"
                      />
                    )}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Budget Categories{" "}
                  <span className="text-muted-foreground font-normal">
                    (pick what applies)
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {BUDGET_CATEGORIES.map((cat) => {
                    const selected = watch("selectedBudgetCats").includes(
                      cat.id,
                    );
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleBudgetCat(cat.id)}
                        data-cy={`onboarding-budget-cat-${cat.id}`}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-all",
                          selected
                            ? "border-primary bg-primary/8 text-foreground"
                            : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span>{cat.icon}</span>
                        <span className="truncate text-xs">{cat.label}</span>
                        {selected && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary ml-auto shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </div>
        )}

        {/* ── Step 4: Goals ────────────────────────────────────────────────── */}
        {currentStep === 4 && (
          <div className={CARD_BODY_CLASS}>
            <CardHeader className="text-center space-y-3 pb-2 pt-6">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Target className="h-8 w-8 text-primary" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-xl">
                  {ONBOARDING_MESSAGES.goalsTitle}
                </CardTitle>
                <CardDescription>
                  {ONBOARDING_MESSAGES.goalsDesc}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col pt-4 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 flex-1">
                {GOAL_PRESETS.map((goal) => {
                  const isSelected = watch("selectedGoals").includes(goal.id);
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => toggleGoal(goal.id)}
                      data-cy={`onboarding-goal-${goal.id}`}
                      className={cn(
                        "relative flex items-start gap-3 p-3 rounded-xl border-2 text-left transition-all duration-200",
                        isSelected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                          : "border-border hover:border-primary/50 hover:bg-secondary/50",
                      )}
                    >
                      <div
                        className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 mt-0.5",
                          goal.color,
                        )}
                      >
                        {goal.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm leading-tight">
                          {goal.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {goal.description}
                        </p>
                        <p className="text-xs text-muted-foreground/70 mt-0.5 italic">
                          {goal.example}
                        </p>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-center text-muted-foreground pt-3">
                {watch("selectedGoals").length === 0
                  ? ONBOARDING_MESSAGES.goalsSkipHint
                  : ONBOARDING_MESSAGES.goalsSelected(
                      watch("selectedGoals").length,
                    )}
              </p>
            </CardContent>
          </div>
        )}

        {/* ── Step 5: Finish ───────────────────────────────────────────────── */}
        {currentStep === 5 && (
          <div className={CARD_BODY_CLASS}>
            <CardHeader className="text-center space-y-2 pb-2 pt-6 shrink-0">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-xl">
                {ONBOARDING_MESSAGES.finishTitle}
              </CardTitle>
              <CardDescription>
                {ONBOARDING_MESSAGES.finishDesc(watch("name"))}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto py-3 flex flex-col gap-3">
              <div className="p-3 rounded-xl bg-secondary/50 space-y-2">
                <h4 className="font-medium text-xs text-muted-foreground uppercase tracking-wider">
                  {ONBOARDING_MESSAGES.finishSetupLabel}
                </h4>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm">{watch("name") || "User"}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm truncate">{watch("email")}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <DollarSign className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm">
                      {currencies.find((c) => c.value === selectedCurrency)
                        ?.label ?? selectedCurrency}
                      {watch("monthlyIncome") &&
                        ` · ${currencySymbol}${Number(watch("monthlyIncome")).toLocaleString()}/mo`}
                    </span>
                  </div>
                  {watch("selectedBudgetCats").length > 0 && (
                    <div className="flex items-center gap-2.5">
                      <Wallet className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="text-sm">
                        {watch("selectedBudgetCats").length} budget
                        {watch("selectedBudgetCats").length > 1 ? "ies" : "y"}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <Target className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm">
                      {watch("selectedGoals").length > 0
                        ? `${watch("selectedGoals").length} focus area${watch("selectedGoals").length > 1 ? "s" : ""}`
                        : "No goals selected yet"}
                    </span>
                  </div>
                </div>
              </div>

              {watch("selectedGoals").length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {watch("selectedGoals").map((goalId) => {
                    const goal = GOAL_PRESETS.find((g) => g.id === goalId);
                    if (!goal) return null;
                    return (
                      <div
                        key={goalId}
                        className={cn(
                          "px-2 py-0.5 rounded-full text-xs font-medium border flex items-center gap-1",
                          goal.color,
                        )}
                      >
                        {goal.icon}
                        {goal.title}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/8">
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {ONBOARDING_MESSAGES.finishPrivacyTitle}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {ONBOARDING_MESSAGES.finishPrivacyDesc}
                  </p>
                </div>
              </div>
            </CardContent>
          </div>
        )}

        {/* Navigation */}
        <CardContent className="pt-0 pb-6">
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
              data-cy="onboarding-next-button"
              className={cn(
                "h-12 text-base",
                currentStep === 1 ? "w-full" : "flex-1",
              )}
            >
              {currentStep === ONBOARDING_STEPS.length ? (
                <>
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              ) : currentStep === 4 && watch("selectedGoals").length === 0 ? (
                "Skip"
              ) : currentStep === 3 ? (
                "Continue"
              ) : (
                <>
                  {currentStep === 1 ? "Get Started" : "Continue"}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              )}
            </Button>
          </div>

          {/* Sign in banner — only shown when an account already exists */}
          {firstUser && (
            <div className="flex items-center justify-between mt-4 px-3 py-2.5 rounded-lg border bg-secondary/50">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserCircle className="size-4 shrink-0" />
                <span>
                  <span className="font-medium text-foreground">
                    {firstUser.name}
                  </span>{" "}
                  is already set up on this device
                </span>
              </div>
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="text-sm font-medium text-primary hover:underline flex items-center gap-1 shrink-0 ml-3"
              >
                Sign in <ArrowRight className="size-3.5" />
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
