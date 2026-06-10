"use client";

import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { ICON_MAP, ICON_OPTIONS } from "@/features/finance/constants";
import { useSavingsGoals } from "@/features/goals/hooks/useGoals";
import type { RootState } from "@/store/index";
import { useSelector } from "react-redux";
import { SavingsGoalDialogProps, SavingsGoalFormData } from "../types";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { savingsGoalSchema, type SavingsGoal } from "@/lib/validation/schemas/goal.schema";
import { isDuplicateSavingsGoal } from "@/lib/validation/duplicate-checks/finance-goal.validator";
import { useToast } from "@/hooks/use-toast";

export function SavingsFinanceForm({
  editingGoalId = null,
  onSave,
}: Omit<SavingsGoalDialogProps, "open" | "onOpenChange">) {
  const { toast } = useToast();
  const currentEmail = useCurrentEmail();
  const defaultCurrency = useSelector((state: RootState) => state.app.currency);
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
  } = useForm<SavingsGoal & {
    currency: string;
    icon: string;
  }>({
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

  const selectedCurrency = watch("currency");

  const onSubmit = async (data: SavingsGoal & {
    currency: string;
    icon: string;
  }) => {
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

    if (onSave) {
      await onSave(data);
    } else {
      throw new Error("onSave handler is required for SavingsFinanceForm");
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="title">Goal Name</Label>
          <Controller
            control={control}
            name="title"
            render={({ field }) => (
              <div className="space-y-1">
                <Input
                  {...field}
                  id="title"
                  placeholder="e.g. Emergency Fund"
                />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title.message}</p>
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
              <div className="space-y-1">
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((opt) => {
                      const Icon = ICON_MAP[opt.value];
                      return (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            {opt.label}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {errors.icon && (
                  <p className="text-xs text-destructive">{errors.icon.message}</p>
                )}
              </div>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="target">Target Amount</Label>
            <Controller
              control={control}
              name="targetAmount"
              render={({ field }) => (
                <div className="space-y-1">
                  <CurrencyInput
                    id="target"
                    value={field.value}
                    currency={selectedCurrency || defaultCurrency}
                    onValueChange={field.onChange}
                  />
                  {errors.targetAmount && (
                    <p className="text-xs text-destructive">{errors.targetAmount.message}</p>
                  )}
                </div>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="current">Amount Saved</Label>
            <Controller
              control={control}
              name="currentAmount"
              render={({ field }) => (
                <div className="space-y-1">
                  <CurrencyInput
                    id="current"
                    value={field.value}
                    currency={selectedCurrency || defaultCurrency}
                    onValueChange={field.onChange}
                  />
                  {errors.currentAmount && (
                    <p className="text-xs text-destructive">{errors.currentAmount.message}</p>
                  )}
                </div>
              )}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="deadline">Target Date (optional)</Label>
          <Controller
            control={control}
            name="deadline"
            render={({ field }) => (
              <div className="space-y-1">
                <Input
                  {...field}
                  id="deadline"
                  type="date"
                />
                {errors.deadline && (
                  <p className="text-xs text-destructive">{errors.deadline.message}</p>
                )}
              </div>
            )}
          />
        </div>
      </div>

      <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
        <Button
          className="flex-1"
          onClick={handleSubmit(onSubmit)}
          disabled={!isValid || isSubmitting}
        >
          {isEditing ? "Update Goal" : "Create Goal"}
        </Button>
      </DialogFooter>
    </div>
  );
}
