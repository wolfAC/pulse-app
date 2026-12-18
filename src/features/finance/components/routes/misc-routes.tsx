"use client";

/** The remaining finance sheets, one per route: the add chooser, the statement import and splitting an expense. */
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useRouteId } from "@/hooks/useEditParam";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useAIMemory } from "@/features/ai/hooks/queries";
import { useUpsertAIMemory } from "@/features/ai/hooks/mutations";
import type { Transaction } from "@/features/finance/types";
import { useImportTransactions, useSetCashBalance, useSplitExpense } from "../../hooks/mutations";
import { useDebts, useTransaction } from "../../hooks/queries";
import { SplitExpenseDialog } from "../debt-dialogs";
import { StatementImportDialog } from "../statement-import-dialog";

/** "What do you want to add?" on the Commitments tab. Picking one replaces this sheet with that form. */
export function AddChooserRoute() {
  const router = useRouter();
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <ResponsiveDialogContent className="max-w-sm" data-cy="add-chooser">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
          <DialogTitle>What do you want to add?</DialogTitle>
          <DialogDescription>Savings goals and recurring payments both live on this tab.</DialogDescription>
        </ResponsiveDialogHeader>
        <div className="grid gap-2 p-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" className="justify-start" onClick={() => router.replace("/finance/savings/add")} data-cy="add-choose-savings">
            Savings goal
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => router.replace("/finance/recurring/add")} data-cy="add-choose-recurring">
            Recurring payment
          </Button>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Import a bank statement. */
export function StatementImportRoute() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const importTransactions = useImportTransactions();
  const setCashBalance = useSetCashBalance();
  const cashBalance = usePrefs((p) => p.cashBalance).data ?? null;
  const upsertMemory = useUpsertAIMemory();
  const { entries: memory } = useAIMemory(currentEmail || undefined);
  // The user's saved "payee means category" rules, so a statement import files known people and shops the same way.
  const categoryRules = Object.fromEntries(memory.filter((m) => m.kind === "category_rule").map((m) => [m.subject, m.content]));

  const handleRememberRules = async (rules: { subject: string; category: string }[]) => {
    let saved = 0;
    let lastError = "";
    for (const rule of rules) {
      try {
        await upsertMemory.mutateAsync({ userEmail: currentEmail, kind: "category_rule", subject: rule.subject, content: rule.category });
        saved += 1;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Could not save a rule.";
      }
    }
    if (saved > 0) toast({ title: "Rules saved", description: `${saved} ${saved === 1 ? "person" : "people"} will be filed the same way next time.` });
    if (lastError) toast({ variant: "destructive", title: "Some rules were not saved", description: lastError });
  };

  const handleSetBalance = async (amount: number, asOf: string) => {
    // A statement older than the balance already stored must not overwrite it.
    if (cashBalance && cashBalance.asOf > asOf) return;
    try {
      await setCashBalance.mutateAsync({ userEmail: currentEmail, amount, asOf });
      toast({ title: "Balance updated", description: `Your bank balance is set to ${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)} for the forecast.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Could not save the balance", description: error instanceof Error ? error.message : "Something went wrong." });
    }
  };

  const handleImportTransactions = async (transactions: Transaction[]) => {
    try {
      await importTransactions.mutateAsync(transactions);
      toast({ title: "Statement imported", description: `${transactions.length} transactions were added.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Import failed", description: error instanceof Error ? error.message : "Could not save the imported transactions." });
      throw error;
    }
  };

  return (
    <StatementImportDialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      currentEmail={currentEmail}
      onImport={handleImportTransactions}
      categoryRules={categoryRules}
      onRememberRules={handleRememberRules}
      onSetBalance={handleSetBalance}
    />
  );
}

/** Split an expense you paid between friends. */
export function SplitExpenseRoute() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { transaction } = useTransaction(id);
  const { debts } = useDebts(currentEmail);
  const splitExpense = useSplitExpense();
  // What others already owe on this expense from an earlier split.
  const alreadyShared = useMemo(
    () => debts.filter((d) => d.direction === "owed_to_me" && d.expenseId === id && !d.writtenOff).reduce((sum, d) => sum + d.amount, 0),
    [debts, id],
  );

  return (
    <SplitExpenseDialog
      expense={transaction ?? null}
      alreadyShared={alreadyShared}
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
      onConfirm={async (expense, shares) => {
        try {
          await splitExpense.mutateAsync({ expenseId: expense.id, shares });
          toast({
            title: "Expense split",
            description: `${shares.length === 1 ? "1 person owes" : `${shares.length} people owe`} you a share. Record their payments from Commitments.`,
          });
        } catch (error) {
          toast({ variant: "destructive", title: "Could not split the expense", description: error instanceof Error ? error.message : "Something went wrong." });
          throw error;
        }
      }}
    />
  );
}
