"use client";

import { BigInput, FormCard } from "@/components/ui/form-card";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ICON_MAP, ICON_OPTIONS } from "@/features/finance/constants";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useToast } from "@/hooks/use-toast";
import { isDuplicateSavingsGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import {
  savingsGoalSchema,
  type SavingsGoal,
} from "@/lib/validation/schemas/goal.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { SavingsGoalFormData } from "../types";
import { formatMoney } from "../utils/money";
import { FieldError, POP_BODY } from "./form-parts";

// The savings goal form of FinanceDialog.

export interface SavingsFormProps {
  formId: string;
  editingGoalId?: string | null;
  onSave?: (data: SavingsGoalFormData) => Promise<void>;
  onDone?: () => void;
  onValidityChange?: (state: { isValid: boolean; isSubmitting: boolean }) => void;
}

function SavingsFormInner({
  formId,
  editingGoalId = null,
  onSave,
  onDone,
  onValidityChange,
}: SavingsFormProps) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const defaultCurrency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const { goals: savingsGoals } = useSavingsGoals({ userEmail: currentEmail });

  const editingGoal = editingGoalId
    ? savingsGoals.find(
        (g) =>
          (typeof g.id === "number" ? String(g.id) : g.id) === editingGoalId,
      )
    : null;

  const isEditing = Boolean(editingGoal);

  const {
    control,
    handleSubmit,
    watch,
    formState: { isValid, isSubmitting, errors },
  } = useForm<SavingsGoal & { currency: string; icon: string }>({
    resolver: zodResolver(savingsGoalSchema),
    defaultValues: editingGoal
      ? {
          title: editingGoal.title,
          targetAmount: editingGoal.targetAmount,
          currentAmount: editingGoal.currentAmount,
          deadline: editingGoal.deadline ?? "",
          icon: editingGoal.icon ?? "Target",
          currency: editingGoal.currency || defaultCurrency,
        }
      : {
          title: "",
          targetAmount: 0,
          currentAmount: 0,
          deadline: "",
          icon: "Target",
          currency: defaultCurrency,
        },
    mode: "onChange",
  });

  useEffect(() => {
    onValidityChange?.({ isValid, isSubmitting });
  }, [isValid, isSubmitting, onValidityChange]);

  const selectedCurrency = watch("currency");

  const onSubmit = async (
    data: SavingsGoal & { currency: string; icon: string },
  ) => {
    if (!currentEmail) return;

    if (!isEditing) {
      const isDup = await isDuplicateSavingsGoal(data.title, currentEmail);
      if (isDup) {
        toast({
          variant: "destructive",
          title: "Duplicate Record",
          description: "This savings goal already exists.",
        });
        return;
      }
    }

    await onSave?.(data as SavingsGoalFormData);
    onDone?.();
  };

  const [target, saved, deadline] = watch(["targetAmount", "currentAmount", "deadline"]);
  const months = deadline ? Math.ceil((new Date(deadline).getTime() - Date.now()) / (30.44 * 86_400_000)) : 0;
  const perMonth = months > 0 && target > saved ? Math.ceil((target - saved) / months) : 0;

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className={POP_BODY}>
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <>
            <BigInput
              {...field}
              id={`${formId}-title`}
              aria-label="Goal name"
              placeholder="Emergency Fund"
              aria-invalid={!!errors.title && !!field.value}
              aria-describedby={errors.title && field.value ? `${formId}-title-error` : undefined}
            />
            <FieldError id={`${formId}-title-error`} message={field.value ? errors.title?.message : undefined} />
          </>
        )}
      />
      {perMonth > 0 && (
        <p className="mb-2 bg-tint px-3.5 py-3 [clip-path:polygon(0_0,100%_0,calc(100%-1.5rem)_100%,0_100%)]">
          <b className="mr-2 text-2xl">{formatMoney(perMonth, selectedCurrency || defaultCurrency)}</b>a month gets you there
        </p>
      )}
      <FormCard title="Goal">
        <div>
          <Label htmlFor={`${formId}-target`}>Target</Label>
          <Controller
            control={control}
            name="targetAmount"
            render={({ field }) => (
              <div>
                <CurrencyInput
                  id={`${formId}-target`}
                  data-cy="savings-target-amount-input"
                  hideSymbol
                  placeholder="0"
                  value={field.value}
                  currency={selectedCurrency || defaultCurrency}
                  onValueChange={field.onChange}
                  aria-invalid={!!errors.targetAmount && !!field.value}
                  aria-describedby={errors.targetAmount && field.value ? `${formId}-target-error` : undefined}
                />
                <FieldError id={`${formId}-target-error`} message={field.value ? errors.targetAmount?.message : undefined} />
              </div>
            )}
          />
        </div>
        <div>
          <Label htmlFor={`${formId}-current`}>Saved so far</Label>
          <Controller
            control={control}
            name="currentAmount"
            render={({ field }) => (
              <div>
                <CurrencyInput
                  id={`${formId}-current`}
                  hideSymbol
                  placeholder="0"
                  value={field.value}
                  currency={selectedCurrency || defaultCurrency}
                  onValueChange={field.onChange}
                  aria-invalid={!!errors.currentAmount && !!field.value}
                  aria-describedby={errors.currentAmount && field.value ? `${formId}-current-error` : undefined}
                />
                <FieldError id={`${formId}-current-error`} message={field.value ? errors.currentAmount?.message : undefined} />
              </div>
            )}
          />
        </div>
        <div>
          <Label>By</Label>
          <Controller
            control={control}
            name="deadline"
            render={({ field }) => (
              <div>
                <DateFilter value={field.value ?? ""} onChange={field.onChange} variant="full" dataCy="savings-deadline-input" />
                <FieldError id={`${formId}-deadline-error`} message={field.value ? errors.deadline?.message : undefined} />
              </div>
            )}
          />
        </div>
        <div>
          <Label>Icon</Label>
          <Controller
            control={control}
            name="icon"
            render={({ field }) => (
              <div>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    aria-invalid={!!errors.icon && !!field.value}
                    aria-describedby={errors.icon && field.value ? `${formId}-icon-error` : undefined}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((opt) => {
                      const Icon = ICON_MAP[opt.value];
                      return (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div className="flex items-center gap-2">
                            <Icon aria-hidden="true" className="size-4" />
                            {opt.label}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <FieldError id={`${formId}-icon-error`} message={field.value ? errors.icon?.message : undefined} />
              </div>
            )}
          />
        </div>
      </FormCard>
    </form>
  );
}

export function SavingsForm(props: SavingsFormProps) {
  const { goals } = useSavingsGoals({ userEmail: useCurrentEmail() });
  // The form takes its values once, so it waits for the goal it edits.
  if (props.editingGoalId && !goals.some((g) => String(g.id) === props.editingGoalId)) return null;
  return <SavingsFormInner key={props.editingGoalId ?? "new"} {...props} />;
}
