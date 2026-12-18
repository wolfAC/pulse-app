"use client";

import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { TransactionForm, TransactionFormProps, TransactionTypeTabs } from "./transactions-dialog";
import type { TransactionType } from "@/db/entities";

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
  // The sheet is opened for one specific form (budget / savings / transaction), so there is no tab switching.
  const activeTab: FinanceTab = defaultTab;
  const [saveState, setSaveState] = useState<SaveState>({ isValid: false, isSubmitting: false });
  // Income / Expense lives in the page header (beside the title), so the page owns it.
  const [txType, setTxType] = useState<TransactionType>(transactionProps?.transaction?.type ?? "expense");
  const typeTabs = activeTab === "transaction" ? <TransactionTypeTabs value={txType} onChange={setTxType} /> : null;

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
      ? isEditingSavings ? "Edit Savings Goal" : "Add Savings Goal"
      : isEditingTransaction ? "Edit Transaction" : "Add Transaction";

  const dialogDescription =
    activeTab === "budget"
      ? "Set a monthly spending limit per category."
      : activeTab === "savings"
      ? "Set a target amount and track your progress."
      : isEditingTransaction
      ? "Update the details of this transaction."
      : "Record a new income or expense transaction.";

  const formId = `finance-${activeTab}-form`;

  return (
    <ResponsiveDialog
      asPage
      integrated
      open={localOpen}
      onOpenChange={(v) => { if (!v) handleClose(); else onOpenChange(true); }}
    >
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b max-md:**:data-[slot=dialog-description]:truncate"
          actions={!isMobile ? (typeTabs ?? undefined) : undefined}
        >
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </ResponsiveDialogHeader>

        {isMobile && typeTabs && <div className="shrink-0 px-4 pb-4">{typeTabs}</div>}

        <div className="flex-1 overflow-y-auto px-4 md:px-6 pb-4 pt-0 md:pt-4 space-y-5">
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
              type={txType}
              onDone={handleClose}
              onValidityChange={setSaveState}
            />
          )}
        </div>

        <ResponsiveDialogFooter className="px-6 py-4 shrink-0 border-t flex flex-row gap-3 sm:gap-4">
          <Button
            className="flex-1"
            form={formId}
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

export function FinanceDialog(props: FinanceDialogProps) {
  const key =
    props.budgetProps?.editingBudgetId ??
    props.savingsProps?.editingGoalId ??
    String(props.transactionProps?.transaction?.id ?? "new");
  return <FinanceDialogInner key={key} {...props} />;
}
