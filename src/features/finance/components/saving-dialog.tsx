"use client";

import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppContext } from "@/contexts/app-context";
import { ICON_MAP, ICON_OPTIONS } from "@/features/finance/constants";
import { useSavingsGoals } from "@/features/goals/hooks/useGoals";
import { goalsRepo } from "@/repositories/goalsRepo";
import type { RootState } from "@/store/index";
import { useSelector } from "react-redux";
import { SavingsGoalDialogProps, SavingsGoalFormData } from "../types";
import { Controller, useForm } from "react-hook-form";

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function SavingsGoalDialogInner({
  open,
  onOpenChange,
  editingGoalId = null,
}: SavingsGoalDialogProps) {
  const { currentEmail } = useAppContext();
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
    formState: { isValid },
  } = useForm<SavingsGoalFormData>({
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

  const onReset = () => onOpenChange(false);

  const onSubmit = async (data: SavingsGoalFormData) => {
    if (!data.title || !data.targetAmount || !currentEmail) return;

    if (isEditing && editingGoal) {
      await goalsRepo.updateSavingsGoal(editingGoal.id, {
        title: data.title,
        targetAmount: data.targetAmount,
        currentAmount: data.currentAmount,
        deadline: data.deadline || undefined,
        currency: data.currency,
        icon: data.icon,
      });
    } else {
      await goalsRepo.createSavingsGoal({
        userEmail: currentEmail,
        title: data.title,
        targetAmount: data.targetAmount,
        currentAmount: data.currentAmount,
        deadline: data.deadline || undefined,
        currency: data.currency,
        icon: data.icon,
      });
    }

    onReset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onReset();
        else onOpenChange(true);
      }}
    >
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Goal" : "Create Savings Goal"}
          </DialogTitle>
          <DialogDescription>
            Set a target amount and track your progress.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Goal Name</Label>
            <Controller
              control={control}
              name="title"
              rules={{ required: true }}
              render={({ field }) => (
                <Input
                  {...field}
                  id="title"
                  placeholder="e.g. Emergency Fund"
                />
              )}
            />
          </div>

          {/* Icon */}
          <div className="space-y-2">
            <Label>Icon</Label>
            <Controller
              control={control}
              name="icon"
              rules={{ required: true }}
              render={({ field }) => (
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
              )}
            />
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="target">Target Amount</Label>
              <Controller
                control={control}
                name="targetAmount"
                rules={{ required: true, min: 0.01 }}
                render={({ field }) => (
                  <CurrencyInput
                    id="target"
                    value={field.value}
                    currency={selectedCurrency || defaultCurrency}
                    onValueChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="current">Amount Saved</Label>
              <Controller
                control={control}
                name="currentAmount"
                rules={{ required: true, min: 0 }}
                render={({ field }) => (
                  <CurrencyInput
                    id="current"
                    value={field.value}
                    currency={selectedCurrency || defaultCurrency}
                    onValueChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>

          {/* Deadline */}
          <div className="space-y-2">
            <Label htmlFor="deadline">Target Date (optional)</Label>
            <Controller
              control={control}
              name="deadline"
              render={({ field }) => (
                <Input
                  {...field}
                  id="deadline"
                  type="date"
                />
              )}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={onReset}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            disabled={!isValid}
          >
            {isEditing ? "Update Goal" : "Create Goal"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per goal / new
// ---------------------------------------------------------------------------

export function SavingsGoalDialog(props: SavingsGoalDialogProps) {
  return (
    <SavingsGoalDialogInner key={props.editingGoalId ?? "new"} {...props} />
  );
}
