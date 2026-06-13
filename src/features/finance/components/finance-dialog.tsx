"use client";

import { useState, useEffect } from "react";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ResponsiveDialog, ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { BudgetFinanceForm } from "./budget-finance-form";
import { SavingsFinanceForm } from "./savings-finance-form";
import { TransactionFinanceForm } from "./transaction-finance-form";
import { BudgetDialogProps, SavingsGoalDialogProps, TransactionDialogProps } from "../types";

type FinanceTab = "budget" | "savings" | "transaction";

interface FinanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeTab: FinanceTab;
  onTabChange: (tab: FinanceTab) => void;
  budgetProps?: BudgetDialogProps;
  savingsProps?: SavingsGoalDialogProps;
  transactionProps?: TransactionDialogProps;
}

function FinanceDialogInner({
  open,
  onOpenChange,
  activeTab,
  onTabChange,
  budgetProps,
  savingsProps,
  transactionProps,
}: FinanceDialogProps) {
  const [saveState, setSaveState] = useState({ isValid: false, isSubmitting: false });

  useEffect(() => {
    setSaveState({ isValid: false, isSubmitting: false });
  }, [activeTab]);

  const tabs = [
    { value: "budget", label: "Budgets" },
    { value: "savings", label: "Savings" },
    { value: "transaction", label: "Transactions" },
  ] as const;

  const isEditing =
    !!(budgetProps?.editingBudgetId ?? savingsProps?.editingGoalId ?? transactionProps?.transaction);

  const dialogTitle =
    activeTab === "budget"
      ? budgetProps?.editingBudgetId ? "Edit Budget" : "Create Budget"
      : activeTab === "savings"
      ? savingsProps?.editingGoalId ? "Edit Goal" : "Create Savings Goal"
      : transactionProps?.transaction ? "Edit Transaction" : "Add Transaction";

  const dialogDescription =
    activeTab === "budget"
      ? "Set a monthly spending limit for a category to stay on track."
      : activeTab === "savings"
      ? "Set a target amount and track your progress."
      : isEditing
      ? "Update the details of this transaction."
      : "Record a new income or expense transaction.";

  const saveLabel =
    activeTab === "budget"
      ? budgetProps?.editingBudgetId ? "Update Budget" : "Create Budget"
      : activeTab === "savings"
      ? savingsProps?.editingGoalId ? "Update Goal" : "Create Savings Goal"
      : transactionProps?.transaction ? "Save Changes" : "Add Transaction";

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <NavTabs
            value={activeTab}
            onValueChange={(v) => onTabChange(v as FinanceTab)}
            tabs={tabs}
            fullWidthOnMobile
          />
          {activeTab === "budget" && (
            <BudgetFinanceForm
              {...budgetProps!}
              onOpenChange={onOpenChange}
              onValidityChange={setSaveState}
            />
          )}
          {activeTab === "savings" && (
            <SavingsFinanceForm
              {...savingsProps!}
              onOpenChange={onOpenChange}
              onValidityChange={setSaveState}
            />
          )}
          {activeTab === "transaction" && (
            <TransactionFinanceForm
              {...transactionProps!}
              onOpenChange={onOpenChange}
              onValidityChange={setSaveState}
            />
          )}
        </div>

        <DialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form={`finance-${activeTab}-form`}
            type="submit"
            disabled={!saveState.isValid || saveState.isSubmitting}
          >
            {saveLabel}
          </Button>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function FinanceDialog(props: FinanceDialogProps) {
  const key =
    props.budgetProps?.editingBudgetId ??
    props.savingsProps?.editingGoalId ??
    (props.transactionProps?.transaction ? String(props.transactionProps.transaction.id) : null) ??
    "new";
  return <FinanceDialogInner key={key} {...props} />;
}
