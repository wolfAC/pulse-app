"use client";

import { useBudgets } from "@/hooks/useBudgets";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categories } from "@/lib/types/finance";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { useState } from "react";
import { useAppContext } from "@/contexts/app-context";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BudgetFormData {
  category: string;
  limit: number;
  month: string;
}

interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingBudgetId?: string | null;
  onSave?: (data: BudgetFormData) => void;
}

// ---------------------------------------------------------------------------
// Inner component (remounts on key change)
// ---------------------------------------------------------------------------

function BudgetDialogInner({
  open,
  onOpenChange,
  editingBudgetId = null,
  onSave,
}: BudgetDialogProps) {
  const { currentEmail } = useAppContext();
  const { budgets } = useBudgets();

  const editingBudget = editingBudgetId
    ? budgets.find(
        (b) =>
          (typeof b.id === "number" ? String(b.id) : b.id) === editingBudgetId,
      )
    : null;
  const isEditing = Boolean(editingBudget);

  // Initialize directly from props — no useEffect needed
  const [form, setForm] = useState(() =>
    editingBudget
      ? {
          category: editingBudget.category,
          limit: editingBudget.limit.toString(),
          month: editingBudget.month,
        }
      : {
          category: "",
          limit: "",
          month: new Date().toISOString().slice(0, 7),
        },
  );

  const setField =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const reset = () => onOpenChange(false);

  const usedCategories = budgets
    .filter(
      (b) =>
        b.month === form.month &&
        b.userEmail === currentEmail &&
        (typeof b.id === "number" ? String(b.id) : b.id) !== editingBudgetId,
    )
    .map((b) => b.category);

  const availableCategories = categories?.expense?.filter(
    (c) => !usedCategories.includes(c),
  );

  // In edit mode always show the current category even if used elsewhere
  const safeCategory =
    isEditing &&
    editingBudget &&
    !availableCategories.includes(form.category) &&
    form.category
      ? form.category
      : availableCategories.includes(form.category)
        ? form.category
        : "";

  const handleSubmit = async () => {
    if (!form.category || !form.limit || !currentEmail) return;

    if (onSave) {
      onSave({
        category: form.category,
        limit: parseFloat(form.limit),
        month: form.month,
      });
      return;
    }

    if (isEditing && editingBudget) {
      const id =
        typeof editingBudget.id === "number"
          ? editingBudget.id
          : parseInt(String(editingBudget.id), 10);
      if (!isNaN(id)) {
        await budgetsRepo.update(String(id), {
          category: form.category,
          limit: parseFloat(form.limit),
          month: form.month,
        });
      }
    } else {
      await budgetsRepo.create({
        userEmail: currentEmail,
        category: form.category,
        limit: parseFloat(form.limit),
        month: form.month,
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
      <ResponsiveDialogContent className="max-w-lg flex flex-col  h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>
            {isEditing ? "Edit Budget" : "Create Budget"}
          </DialogTitle>
          <DialogDescription>
            Set a monthly spending limit for a category to stay on track.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto  px-6 py-4 space-y-5">
          <div className="space-y-4 mt-2">
            {/* Month */}
            <div className="space-y-2">
              <Label htmlFor="month">Month</Label>
              <Input
                id="month"
                type="month"
                value={form.month}
                onChange={setField("month")}
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={safeCategory}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {isEditing &&
                    editingBudget &&
                    !availableCategories.includes(editingBudget.category) && (
                      <SelectItem value={editingBudget.category}>
                        {editingBudget.category}
                      </SelectItem>
                    )}
                  {availableCategories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Limit */}
            <div className="space-y-2">
              <Label htmlFor="limit">Budget Limit (₹)</Label>
              <CurrencyInput
                id="limit"
                value={parseFloat(form.limit) || 0}
                onChange={(val: number) =>
                  setForm((f) => ({ ...f, limit: val.toString() }))
                }
                placeholder="0.00"
                currency="INR"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t">
          <Button variant="outline" onClick={reset}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!safeCategory || !form.limit}
          >
            {isEditing ? "Update Budget" : "Create Budget"}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Exported wrapper — key forces full remount per budget / new
// ---------------------------------------------------------------------------

export function BudgetDialog(props: BudgetDialogProps) {
  return <BudgetDialogInner key={props.editingBudgetId ?? "new"} {...props} />;
}
