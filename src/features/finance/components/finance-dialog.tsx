"use client";

import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCallback, useEffect, useState } from "react";
import { BudgetForm, BudgetFormProps } from "./budget-dialog";
import { SavingsForm, SavingsFormProps } from "./saving-dialog";
import { TransactionForm, TransactionFormProps } from "./transactions-dialog";

type FinanceTab = "budget" | "savings" | "transaction";

type SaveState = { isValid: boolean; isSubmitting: boolean };

interface FinanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: FinanceTab;
  budgetProps?: Omit<BudgetFormProps, "formId" | "onDone" | "onValidityChange">;
  savingsProps?: Omit<SavingsFormProps, "formId" | "onDone" | "onValidityChange">;
  transactionProps?: Omit<TransactionFormProps, "formId" | "onDone" | "onValidityChange">;
}

const TABS = [
  { value: "budget", label: "Budget" },
  { value: "savings", label: "Savings" },
  { value: "transaction", label: "Transaction" },
] as const;

function FinanceDialogInner({
  open,
  onOpenChange,
  defaultTab = "budget",
  budgetProps,
  savingsProps,
  transactionProps,
}: FinanceDialogProps) {
  const isMobile = useIsMobile();
  const [localOpen, setLocalOpen] = useState(open);
  const [activeTab, setActiveTab] = useState<FinanceTab>(defaultTab);
  const [saveState, setSaveState] = useState<SaveState>({ isValid: false, isSubmitting: false });

  useEffect(() => {
    setLocalOpen(open);
  }, [open]);

  const handleClose = useCallback(() => {
    setLocalOpen(false);
    setTimeout(() => onOpenChange(false), isMobile ? 350 : 200);
  }, [isMobile, onOpenChange]);

  useEffect(() => {
    setSaveState({ isValid: false, isSubmitting: false });
  }, [activeTab]);

  const isEditingBudget = !!(budgetProps?.editingBudgetId || budgetProps?.budget);
  const isEditingSavings = !!savingsProps?.editingGoalId;
  const isEditingTransaction = !!transactionProps?.transaction;

  const dialogTitle =
    activeTab === "budget"
      ? isEditingBudget ? "Edit Budget" : "Create Budget"
      : activeTab === "savings"
      ? isEditingSavings ? "Edit Savings Goal" : "Create Savings Goal"
      : isEditingTransaction ? "Edit Transaction" : "Add Transaction";

  const dialogDescription =
    activeTab === "budget"
      ? "Set a monthly spending limit for a category to stay on track."
      : activeTab === "savings"
      ? "Set a target amount and track your progress."
      : isEditingTransaction
      ? "Update the details of this transaction."
      : "Record a new income or expense transaction.";

  const saveLabel =
    activeTab === "budget"
      ? isEditingBudget ? "Update Budget" : "Create Budget"
      : activeTab === "savings"
      ? isEditingSavings ? "Update Goal" : "Create Goal"
      : isEditingTransaction ? "Save Changes" : "Add Transaction";

  const formId = `finance-${activeTab}-form`;

  return (
    <ResponsiveDialog
      open={localOpen}
      onOpenChange={(v) => { if (!v) handleClose(); else onOpenChange(true); }}
    >
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </ResponsiveDialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          <NavTabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as FinanceTab)}
            tabs={TABS}
            fullWidthOnMobile
          />

          {activeTab === "budget" && (
            <BudgetForm
              key={budgetProps?.editingBudgetId ?? "new"}
              formId={formId}
              {...budgetProps}
              onDone={handleClose}
              onValidityChange={setSaveState}
            />
          )}
          {activeTab === "savings" && (
            <SavingsForm
              key={savingsProps?.editingGoalId ?? "new"}
              formId={formId}
              {...savingsProps}
              onDone={handleClose}
              onValidityChange={setSaveState}
            />
          )}
          {activeTab === "transaction" && (
            <TransactionForm
              key={String(transactionProps?.transaction?.id ?? "new")}
              formId={formId}
              {...transactionProps}
              onDone={handleClose}
              onValidityChange={setSaveState}
            />
          )}
        </div>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form={formId}
            type="submit"
            disabled={!saveState.isValid || saveState.isSubmitting}
          >
            {saveLabel}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function FinanceDialog(props: FinanceDialogProps) {
  const key =
    props.budgetProps?.editingBudgetId ??
    props.savingsProps?.editingGoalId ??
    String(props.transactionProps?.transaction?.id ?? "new");
  return <FinanceDialogInner key={key} {...props} />;
}
