"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebts, useTransactions } from "@/features/finance/hooks/queries";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { useOpenPremiumModal } from "@/features/premium/hooks/usePremiumModal";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { cn, capitalizeFirst } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useDeleteTransaction } from "@/features/finance/hooks/mutations";
import { getLocalMonthKey } from "@/utils/date";
import {
  formatINR as formatCurrency,
  formatINRCompact as formatCurrencyCompact,
  formatDate,
} from "@/utils/formatters";
import {
  CreditCard,
  Download,
  Lock,
  Pencil,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { TransactionsSectionProps, TransactionType } from "../types";

function SummaryStrip({
  income,
  expenses,
  net,
}: {
  income: number;
  expenses: number;
  net: number;
}) {
  const cells = [
    {
      icon: TrendingUp,
      label: "Income",
      value: formatCurrencyCompact(income),
      iconColor: "text-success",
    },
    {
      icon: TrendingDown,
      label: "Expenses",
      value: formatCurrencyCompact(expenses),
      iconColor: "text-destructive",
    },
    {
      icon: Wallet,
      label: "Net",
      value: (net >= 0 ? "+" : "−") + formatCurrencyCompact(Math.abs(net)),
      iconColor: net >= 0 ? "text-success" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden" data-cy="summary-strip">
      <CardContent className="p-0">
        <div className="grid grid-cols-3">
          {cells.map(({ icon: Icon, label, value, iconColor }, index) => (
            <div
              key={label}
              className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
            >
              {index > 0 && (
                <span
                  aria-hidden
                  className="absolute inset-y-[22%] left-0 w-px bg-border"
                />
              )}
              <div className="flex items-baseline justify-center gap-1.5">
                <Icon aria-hidden="true" className={cn("size-3.5", iconColor)} />
                <span className="text-lg font-semibold tabular-nums tracking-tight leading-none">
                  {value}
                </span>
              </div>
              <p className="text-[11px] font-medium text-muted-foreground">
                {label}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

/**
 * Import for people without the Pro plan, as the empty state's second action:
 * a readable button (lock and a Pro tag) that opens the upgrade prompt, instead
 * of the default gate's faded button with a chip over its label.
 */
function LockedImportButton() {
  const upgrade = useOpenPremiumModal();
  return (
    <Button
      variant="outline"
      className="rounded-full"
      onClick={upgrade}
      data-cy="transactions-import-locked"
      aria-label="Import statement. A Pro feature: upgrade to unlock."
    >
      <Lock aria-hidden="true" className="mr-1.5 size-4" />
      Import statement
      <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary-emphasis">
        Pro
      </span>
    </Button>
  );
}

export function TransactionsSection({
  currentEmail,
  onImportTransaction,
  onAddTransaction,
}: TransactionsSectionProps) {
  const deleteTransaction = useDeleteTransaction();
  const router = useRouter();
  const { transactions } = useTransactions({
    userEmail: currentEmail,
    all: true,
  });
  const { debts } = useDebts(currentEmail);
  // What others already owe on each expense you paid (a split), so rows can say so.
  const sharedByExpense = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of debts) {
      if (d.direction !== "owed_to_me" || !d.expenseId || d.writtenOff) continue;
      out.set(d.expenseId, (out.get(d.expenseId) ?? 0) + d.amount);
    }
    return out;
  }, [debts]);
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // ── Month filter state ─────────────────────────────────────────────────────
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const filterLabel = (() => {
    const [y, m] = selectedMonthKey.split("-").map(Number);
    return `${MONTH_NAMES[m - 1]} ${y}`;
  })();

  // ── Filtering ──────────────────────────────────────────────────────────────
  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    transactions.forEach((tx) => cats.add(tx.category));
    return Array.from(cats).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      const matchMonth =
        getLocalMonthKey(new Date(tx.transactionDate)) === selectedMonthKey;
      const matchType = typeFilter === "all" || tx.type === typeFilter;
      const matchCat =
        categoryFilter === "all" || tx.category === categoryFilter;
      return matchMonth && matchType && matchCat;
    });
  }, [transactions, typeFilter, categoryFilter, selectedMonthKey]);

  const totals = useMemo(() => {
    const income = filtered
      .filter((tx) => tx.type === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    const expenses = filtered
      .filter((tx) => tx.type === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    return { income, expenses, net: income - expenses };
  }, [filtered]);

  const grouped = useMemo(() => {
    const groups: Record<string, typeof filtered> = {};
    filtered.forEach((tx) => {
      const d = new Date(tx.transactionDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(tx);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  // With no transactions at all there is nothing to filter or summarise.
  const hasData = transactions.length > 0;

  return (
    <div className="flex h-full flex-col">
      {/* ── Fixed header ──────────────────────────────────────────────────── */}
      {hasData && (
      <div className="shrink-0 space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="shrink-0">
            <DateFilter
              value={selectedMonthKey}
              onChange={setSelectedMonthKey}
              variant="month"
              dataCy="transaction-month-filter"
              fitContent
            />
          </div>
          <Select
            value={categoryFilter}
            onValueChange={setCategoryFilter}
          >
            <SelectTrigger aria-label="Filter by category" data-active={categoryFilter !== "all"} data-cy="finance-category-filter" className="h-8 data-[size=default]:h-9 w-fit shrink-0 text-xs">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {allCategories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as "all" | TransactionType)}
          >
            <SelectTrigger aria-label="Filter by transaction type" data-active={typeFilter !== "all"} data-cy="finance-type-filter" className="h-8 data-[size=default]:h-9 w-32 shrink-0 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="expense">Expense</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      )}

      {/* ── Transaction list ──────────────────────────────────────────────── */}
      <div className={cn("flex-1 overflow-y-auto no-scrollbar space-y-4", hasData && "mt-4")}>
        {hasData && <SummaryStrip {...totals} />}
        {/* The count and Import sit above the list. With nothing to list, Import moves into the empty state instead. */}
        {filtered.length > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">
              {filtered.length} transaction{filtered.length !== 1 ? "s" : ""}
            </span>
            <FeatureGate feature={PREMIUM_FEATURES.PDF_IMPORT}>
              <Button size="sm" variant="outline" onClick={onImportTransaction} data-cy="transactions-import-button">
                <Download aria-hidden="true" className="mr-1 size-3.5" />
                Import
              </Button>
            </FeatureGate>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            centered
            title={hasData ? "No transactions found" : "No transactions yet"}
            description={
              hasData
                ? `No transactions found for ${filterLabel}. Adjust filters or add a new transaction to your history.`
                : "Add your first transaction, or import a bank statement to fill your history in one go."
            }
            action={{
              label: "Add Transaction",
              onClick: onAddTransaction,
            }}
            secondary={
              <FeatureGate feature={PREMIUM_FEATURES.PDF_IMPORT} fallback={<LockedImportButton />}>
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={onImportTransaction}
                  data-cy="transactions-import-button"
                >
                  <Download aria-hidden="true" className="mr-1.5 size-4" />
                  Import statement
                </Button>
              </FeatureGate>
            }
          />
        ) : (
          <>
            <div className="space-y-6">
              {grouped.map(([date, txs]) => (
                <div key={date} className="space-y-2">
                  <p className="px-1 text-xs font-medium text-muted-foreground">
                    {formatDate(new Date(date + "T12:00:00").getTime(), {
                      includeWeekday: true,
                    })}
                  </p>
                  <div data-glass className="overflow-hidden rounded-2xl border border-border bg-card shadow-surface divide-y divide-border">
                    {txs.map((tx) => (
                      <Card
                        key={tx.id}
                        data-cy="transaction-item"
                        data-glass="off"
                        className="gap-0 rounded-none border-0 bg-transparent py-0 shadow-none transition-colors hover:bg-foreground/4"
                      >
                        <CardContent className="flex min-h-14 items-center gap-3 px-3 py-2.5">
                          <div
                            className={cn(
                              "icon-tile size-9 rounded-xl",
                              tx.type === "income" ? "text-success" : "text-destructive",
                            )}
                          >
                            {tx.type === "income" ? (
                              <TrendingUp aria-hidden="true" className="size-4" />
                            ) : (
                              <TrendingDown aria-hidden="true" className="size-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {capitalizeFirst(tx.counterParty || tx.note || tx.category)}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {tx.category}
                              {sharedByExpense.has(tx.id) && (
                                <span data-cy="transaction-shared"> · Shared: others owe {formatCurrency(sharedByExpense.get(tx.id) ?? 0)}</span>
                              )}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 text-sm font-semibold tabular-nums",
                              tx.type === "income"
                                ? "text-success"
                                : "text-foreground",
                            )}
                          >
                            {tx.type === "income" ? "+" : "−"}
                            {formatCurrency(tx.amount)}
                          </span>
                          {tx.type === "expense" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-9 shrink-0 text-muted-foreground hover:text-primary hover:bg-transparent!"
                              onClick={() => router.push(`/finance/transaction/split/${tx.id}`)}
                              data-cy="transaction-split-button"
                            >
                              <Users className="size-4" />
                              <span className="sr-only">Split this expense</span>
                            </Button>
                          )}
                          <Link
                            href={`/finance/transaction/edit/${tx.id}`}
                            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-primary transition-colors"
                            data-cy="transaction-edit-button"
                          >
                            <Pencil className="size-4" />
                            <span className="sr-only">Edit transaction</span>
                          </Link>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-9 shrink-0 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                                data-cy="transaction-delete-button"
                              >
                                <Trash2 className="size-4" />
                                <span className="sr-only">Delete transaction</span>
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete transaction?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This transaction will be permanently deleted.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter className="flex-row justify-end">
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  data-cy="transaction-confirm-delete"
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  onClick={async () => {
                                    if (!tx.id) return;
                                    try {
                                      await deleteTransaction.mutateAsync(tx.id);
                                      toast({
                                        title: "Transaction deleted",
                                        description:
                                          "The transaction has been removed.",
                                      });
                                    } catch (error) {
                                      toast({
                                        variant: "destructive",
                                        title: "Failed to delete transaction",
                                        description:
                                          error instanceof Error
                                            ? error.message
                                            : "Something went wrong while deleting the transaction.",
                                      });
                                    }
                                  }}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
