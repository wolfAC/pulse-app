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
import { useSavingsGoals } from "@/hooks/useGoals";
import { goalsRepo } from "@/repositories/goalsRepo";
import type { RootState } from "@/store/index";
import {
  Car,
  Gift,
  Home,
  PersonStanding,
  Plane,
  Shield,
  Sparkles,
  Target,
} from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const ICON_MAP: Record<string, React.ElementType> = {
  Target,
  Plane,
  Car,
  Home,
  Shield,
  Gift,
  Sparkles,
  PersonStanding,
};

const ICON_OPTIONS = [
  { value: "Target", label: "Goal" },
  { value: "Plane", label: "Travel" },
  { value: "Car", label: "Vehicle" },
  { value: "Home", label: "Home" },
  { value: "Shield", label: "Emergency" },
  { value: "Gift", label: "Gift" },
  { value: "Sparkles", label: "Other" },
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SavingsGoalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGoalId?: string | null;
}

const emptyForm = {
  title: "",
  targetAmount: 0,
  currentAmount: 0,
  deadline: "",
  icon: "Target",
  currency: "INR",
};

// ---------------------------------------------------------------------------
// Component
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

  const [form, setForm] = useState(() => {
    if (editingGoal) {
      return {
        title: editingGoal.title,
        targetAmount: editingGoal.targetAmount,
        currentAmount: editingGoal.currentAmount,
        deadline: editingGoal.deadline ?? "",
        icon: editingGoal.icon ?? "Target",
        currency: editingGoal.currency || defaultCurrency,
      };
    }
    return {
      ...emptyForm,
      currency: defaultCurrency,
    };
  });

  const setField =
    (key: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const reset = () => {
    setForm({
      ...emptyForm,
      currency: defaultCurrency,
    });
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.targetAmount || !currentEmail) return;

    if (isEditing && editingGoal) {
      const id =
        typeof editingGoal.id === "number"
          ? editingGoal.id
          : parseInt(String(editingGoal.id), 10);
      if (!isNaN(id)) {
        await goalsRepo.updateSavingsGoal(String(id), {
          title: form.title,
          targetAmount: form.targetAmount,
          currentAmount: form.currentAmount,
          deadline: form.deadline || undefined,
          currency: form.currency,
          icon: form.icon,
        });
      }
    } else {
      await goalsRepo.createSavingsGoal({
        userEmail: currentEmail,
        title: form.title,
        targetAmount: form.targetAmount,
        currentAmount: form.currentAmount,
        deadline: form.deadline || undefined,
        currency: form.currency,
        icon: form.icon,
      });
    }

    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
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
            <Input
              id="title"
              placeholder="e.g. Emergency Fund"
              value={form.title}
              onChange={setField("title")}
            />
          </div>

          {/* Icon */}
          <div className="space-y-2">
            <Label>Icon</Label>
            <Select
              value={form.icon}
              onValueChange={(v) => setForm((f) => ({ ...f, icon: v }))}
            >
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
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="target">Target Amount</Label>
              <CurrencyInput
                id="target"
                value={form.targetAmount}
                currency={form.currency}
                onChange={(val: number) =>
                  setForm((f) => ({ ...f, targetAmount: val }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="current">Amount Saved</Label>
              <CurrencyInput
                id="current"
                value={form.currentAmount}
                currency={form.currency}
                onChange={(val: number) =>
                  setForm((f) => ({ ...f, currentAmount: val }))
                }
              />
            </div>
          </div>

          {/* Deadline */}
          <div className="space-y-2">
            <Label htmlFor="deadline">Target Date (optional)</Label>
            <Input
              id="deadline"
              type="date"
              value={form.deadline}
              onChange={setField("deadline")}
            />
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={reset}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.title || !form.targetAmount}
          >
            {isEditing ? "Update Goal" : "Create Goal"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}

export function SavingsGoalDialog(props: SavingsGoalDialogProps) {
  return (
    <SavingsGoalDialogInner key={props.editingGoalId ?? "new"} {...props} />
  );
}
