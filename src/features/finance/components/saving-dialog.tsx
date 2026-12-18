"use client";

import { FormCard, FormColumns } from "@/components/ui/form-card";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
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
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { SavingsGoalDialogProps, SavingsGoalFormData } from "../types";

// ---------------------------------------------------------------------------
// Shared form — reused by SavingsGoalDialog and FinanceDialog
// ---------------------------------------------------------------------------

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

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FormColumns>
        <FormCard title="Goal">
          <div className="space-y-2">
            <Label htmlFor={`${formId}-title`}>Goal Name</Label>
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <Input
                    {...field}
                    id={`${formId}-title`}
                    placeholder="Emergency Fund"
                    aria-invalid={!!errors.title && !!field.value}
                    aria-describedby={errors.title && field.value ? `${formId}-title-error` : undefined}
                  />
                  {errors.title && field.value && (
                    <p id={`${formId}-title-error`} role="alert" className="text-xs text-destructive">{errors.title.message}</p>
                  )}
                </div>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>Icon</Label>
            <Controller
              control={control}
              name="icon"
              render={({ field }) => (
                <div className="space-y-1.5">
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
                  {errors.icon && field.value && (
                    <p id={`${formId}-icon-error`} role="alert" className="text-xs text-destructive">{errors.icon.message}</p>
                  )}
                </div>
              )}
            />
          </div>

        </FormCard>
        <FormCard title="Target">
          <div className="grid grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor={`${formId}-target`}>Target Amount</Label>
              <Controller
                control={control}
                name="targetAmount"
                render={({ field }) => (
                  <div className="space-y-1.5">
                    <CurrencyInput
                      id={`${formId}-target`}
                      data-cy="savings-target-amount-input"
                      value={field.value}
                      currency={selectedCurrency || defaultCurrency}
                      onValueChange={field.onChange}
                      aria-invalid={!!errors.targetAmount && !!field.value}
                      aria-describedby={errors.targetAmount && field.value ? `${formId}-target-error` : undefined}
                    />
                    {errors.targetAmount && !!field.value && (
                      <p id={`${formId}-target-error`} role="alert" className="text-xs text-destructive">
                        {errors.targetAmount.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${formId}-current`}>Amount Saved</Label>
              <Controller
                control={control}
                name="currentAmount"
                render={({ field }) => (
                  <div className="space-y-1.5">
                    <CurrencyInput
                      id={`${formId}-current`}
                      value={field.value}
                      currency={selectedCurrency || defaultCurrency}
                      onValueChange={field.onChange}
                      aria-invalid={!!errors.currentAmount && !!field.value}
                      aria-describedby={errors.currentAmount && field.value ? `${formId}-current-error` : undefined}
                    />
                    {errors.currentAmount && !!field.value && (
                      <p id={`${formId}-current-error`} role="alert" className="text-xs text-destructive">
                        {errors.currentAmount.message}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Target Date (optional)</Label>
            <Controller
              control={control}
              name="deadline"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <DateFilter
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    variant="full"
                    dataCy="savings-deadline-input"
                  />
                  {errors.deadline && field.value && (
                    <p id={`${formId}-deadline-error`} role="alert" className="text-xs text-destructive">{errors.deadline.message}</p>
                  )}
                </div>
              )}
            />
          </div>
        </FormCard>
      </FormColumns>
    </form>
  );
}

export function SavingsForm(props: SavingsFormProps) {
  return <SavingsFormInner key={props.editingGoalId ?? "new"} {...props} />;
}

// ---------------------------------------------------------------------------
// Standalone dialog wrapper
// ---------------------------------------------------------------------------

function SavingsGoalDialogInner({
  open,
  onOpenChange,
  editingGoalId = null,
  onSave,
}: SavingsGoalDialogProps & {
  onSave?: (data: SavingsGoalFormData) => Promise<void>;
}) {
  const [saveState, setSaveState] = useState({ isValid: false, isSubmitting: false });
  const isEditing = !!editingGoalId;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate">
          <DialogTitle>
            {isEditing ? "Edit Goal" : "Add Savings Goal"}
          </DialogTitle>
          <DialogDescription>
            Set a target amount and track your progress.
          </DialogDescription>
        </ResponsiveDialogHeader>
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 [--fc-top:-1rem]">
          <SavingsForm
            formId="savings-standalone-form"
            editingGoalId={editingGoalId}
            onSave={onSave}
            onDone={() => onOpenChange?.(false)}
            onValidityChange={setSaveState}
          />
        </div>
        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form="savings-standalone-form"
            type="submit"
            disabled={!saveState.isValid || saveState.isSubmitting}
          >
            Save
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function SavingsGoalDialog(props: SavingsGoalDialogProps) {
  return (
    <SavingsGoalDialogInner key={props.editingGoalId ?? "new"} {...props} />
  );
}
