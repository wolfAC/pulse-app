"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import type { TransactionType } from "@/db/entities";
import { BudgetForm, type BudgetFormProps } from "./budget-dialog";
import { DeleteButton, SaveButton } from "./form-parts";
import { SavingsForm, type SavingsFormProps } from "./saving-dialog";
import { TransactionForm, type TransactionFormProps } from "./transactions-dialog";

type FinanceTab = "budget" | "savings" | "transaction";

type SaveState = { isValid: boolean; isSubmitting: boolean };
type Own = "formId" | "onDone" | "onValidityChange";

interface FinanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: FinanceTab;
  budgetProps?: Omit<BudgetFormProps, Own>;
  savingsProps?: Omit<SavingsFormProps, Own>;
  transactionProps?: Omit<TransactionFormProps, Own | "type">;
  /** Editing: deletes the thing. The page owns the toasts and leaves. */
  onDelete?: () => void;
  /** Editing an expense: share it with other people. */
  onSplit?: () => void;
}

const QUESTION: Record<FinanceTab, string> = { transaction: "How much?", budget: "How much may it cost?", savings: "What are you saving for?" };
const SAVE: Record<FinanceTab, string> = { transaction: "Save expense", budget: "Save budget", savings: "Save goal" };
const DELETE: Record<Exclude<FinanceTab, "savings">, { title: string; description: string }> = {
  transaction: { title: "Delete this transaction?", description: "It leaves your balance and budgets. This cannot be undone." },
  budget: { title: "Delete this budget?", description: "This budget is removed for good. Your transactions stay." },
};

function FinanceDialogInner({ open, onOpenChange, defaultTab = "budget", budgetProps, savingsProps, transactionProps, onDelete, onSplit }: FinanceDialogProps) {
  const [localOpen, setLocalOpen] = useState(open);
  const [saveState, setSaveState] = useState<SaveState>({ isValid: false, isSubmitting: false });
  // Income / Expense sits at the top of the pop-up.
  const [txType, setTxType] = useState<TransactionType>(transactionProps?.transaction?.type ?? "expense");
  const transaction = defaultTab === "transaction" ? transactionProps?.transaction : undefined;
  const editing = !!(transaction || (defaultTab === "budget" && (budgetProps?.editingBudgetId || budgetProps?.budget)) || (defaultTab === "savings" && savingsProps?.editingGoalId));

  useEffect(() => {
    setLocalOpen(open);
  }, [open]);

  const handleClose = useCallback(() => {
    setLocalOpen(false);
    setTimeout(() => onOpenChange(false), 200);
  }, [onOpenChange]);

  const formId = `finance-${defaultTab}-form`;
  const save = editing ? "Save changes" : defaultTab === "transaction" && txType === "income" ? "Save income" : SAVE[defaultTab];
  const form = { formId, onDone: handleClose, onValidityChange: setSaveState };

  return (
    <ResponsiveDialog
      asPage
      plates={defaultTab === "transaction" ? "pale-navy" : "blue-pale"}
      open={localOpen}
      onOpenChange={(v) => { if (!v) handleClose(); else onOpenChange(true); }}
    >
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader
          actions={defaultTab === "transaction" ? (
            <Segments
              label="Income or expense"
              dataCy="transaction-type"
              value={txType}
              onValueChange={setTxType}
              options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]}
              className="h-9 w-48"
            />
          ) : undefined}
        >
          <DialogTitle>{QUESTION[defaultTab]}</DialogTitle>
          <DialogDescription>{`${editing ? "Change" : "Add"} a ${defaultTab === "savings" ? "savings goal" : defaultTab}.`}</DialogDescription>
        </ResponsiveDialogHeader>

        {defaultTab === "budget" && <BudgetForm {...form} {...budgetProps} />}
        {defaultTab === "savings" && <SavingsForm {...form} {...savingsProps} />}
        {defaultTab === "transaction" && <TransactionForm {...form} {...transactionProps} type={txType} />}

        <ResponsiveDialogFooter>
          <SaveButton form={formId} disabled={!saveState.isValid || saveState.isSubmitting}>
            {save}
          </SaveButton>
          {(onDelete || onSplit) && (
            <div className="flex justify-center gap-2">
              {onSplit && txType === "expense" && (
                <Button type="button" variant="ghost" onClick={onSplit} data-cy="transaction-dialog-split">Split</Button>
              )}
              {onDelete && defaultTab !== "savings" && <DeleteButton label={defaultTab === "budget" ? "Delete budget" : "Delete"} {...DELETE[defaultTab]}
                  {...(defaultTab === "budget" && { title: `Delete the ${budgetProps?.budget?.category} budget?` })}
                  onConfirm={onDelete}
                  {...(defaultTab === "budget" ? { dataCy: "budget-delete-button", confirmCy: "budget-confirm-delete" } : { dataCy: "transaction-dialog-delete" })}
                />}
            </div>
          )}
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
