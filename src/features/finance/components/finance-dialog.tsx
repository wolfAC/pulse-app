"use client";

import * as React from "react";
import { useState } from "react";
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

export function FinanceDialog({
  open,
  onOpenChange,
  activeTab,
  onTabChange,
  budgetProps,
  savingsProps,
  transactionProps,
}: FinanceDialogProps) {
  const tabs = [
    { value: "budget", label: "Budgets" },
    { value: "savings", label: "Savings" },
    { value: "transaction", label: "Transactions" },
  ] as const;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col h-[90vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0 border-b">
          <div className="flex items-center justify-between">
            <DialogTitle>
              {activeTab === "budget" && (budgetProps?.editingBudgetId ? "Edit Budget" : "Create Budget")}
              {activeTab === "savings" && (savingsProps?.editingGoalId ? "Edit Goal" : "Create Savings Goal")}
              {activeTab === "transaction" && (transactionProps?.transaction ? "Edit Transaction" : "Add Transaction")}
            </DialogTitle>
          </div>
          <DialogDescription className="mt-2">
            {activeTab === "budget" && "Set a monthly spending limit for a category to stay on track."}
            {activeTab === "savings" && "Set a target amount and track your progress."}
            {activeTab === "transaction" && (transactionProps?.transaction ? "Update the details of this transaction." : "Record a new income or expense transaction.")}
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4">
          <NavTabs
            value={activeTab}
            onValueChange={(v) => onTabChange(v as FinanceTab)}
            tabs={tabs}
            fullWidthOnMobile
          />
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {activeTab === "budget" && (
            <BudgetFinanceForm
              {...budgetProps!}
            />
          )}
          {activeTab === "savings" && (
            <SavingsFinanceForm
              {...savingsProps!}
            />
          )}
          {activeTab === "transaction" && (
            <TransactionFinanceForm
              {...transactionProps!}
            />
          )}
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
