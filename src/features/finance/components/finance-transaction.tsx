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
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { RootState } from "@/store/index";
import { getLocalMonthKey } from "@/utils/date";
import {
  formatINR as formatCurrency,
  formatINRCompact as formatCurrencyCompact,
  formatDate,
} from "@/utils/formatters";
import {
  CreditCard,
  Download,
  Pencil,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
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
      iconColor: "text-green-500",
    },
    {
      icon: TrendingDown,
      label: "Expenses",
      value: formatCurrencyCompact(expenses),
      iconColor: "text-orange-500",
    },
    {
      icon: Wallet,
      label: "Net",
      value: (net >= 0 ? "+" : "−") + formatCurrencyCompact(Math.abs(net)),
      iconColor: net >= 0 ? "text-emerald-500" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden">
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
                  className="absolute inset-y-[22%] left-0 w-px bg-gradient-to-b from-transparent via-border to-transparent"
                />
              )}
              <div className="flex items-baseline justify-center gap-1.5">
                <Icon className={cn("size-3.5", iconColor)} />
                <span className="font-mono text-lg font-bold tabular-nums leading-none">
                  {value}
                </span>
              </div>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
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

export function TransactionsSection({
  currentEmail,
  onImportTransaction,
  onAddTransaction,
}: TransactionsSectionProps) {
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const { transactions } = useTransactions({
    userEmail: currentEmail,
    all: true,
  });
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

  return (
    <div className="flex h-full flex-col">
      {/* ── Fixed header ──────────────────────────────────────────────────── */}
      <div className="shrink-0 space-y-4">
        <SummaryStrip {...totals} />

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <DateFilter
            value={selectedMonthKey}
            onChange={setSelectedMonthKey}
            variant="month"
            dataCy="transaction-month-filter"
            fitContent
          />
          <Select
            value={categoryFilter}
            onValueChange={setCategoryFilter}
          >
            <SelectTrigger aria-label="Filter by category" data-cy="finance-category-filter" className="h-8 w-fit shrink-0 text-xs">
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
            <SelectTrigger aria-label="Filter by transaction type" data-cy="finance-type-filter" className="h-8 w-32 shrink-0 text-xs">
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

      {/* ── Transaction list ──────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto no-scrollbar mt-4 space-y-4">
        {filtered.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            centered
            title="No transactions found"
            description={`No transactions found for ${filterLabel}. Adjust filters or add a new transaction to your history.`}
            action={{
              label: "Add Transaction",
              onClick: onAddTransaction,
            }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground font-medium">
                {filtered.length} transaction{filtered.length !== 1 ? "s" : ""}
              </span>
              <FeatureGate feature={PREMIUM_FEATURES.PDF_IMPORT}>
                <Button size="sm" variant="outline" onClick={onImportTransaction}>
                  <Download className="mr-1 h-3.5 w-3.5" />
                  Import
                </Button>
              </FeatureGate>
            </div>

            <div className="space-y-6">
              {grouped.map(([date, txs]) => (
                <div key={date} className="space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {formatDate(new Date(date + "T12:00:00").getTime(), {
                      includeWeekday: true,
                    })}
                  </p>
                  <div className="space-y-2">
                    {txs.map((tx) => (
                      <Card
                        key={tx.id}
                        data-cy="transaction-item"
                        className="transition-colors hover:border-primary/30"
                      >
                        <CardContent className="flex items-center gap-3 p-3">
                          <div
                            className={cn(
                              "flex size-9 items-center justify-center rounded-lg shrink-0",
                              tx.type === "income"
                                ? "bg-green-500/10 text-green-600"
                                : "bg-destructive/10 text-destructive",
                            )}
                          >
                            {tx.type === "income" ? (
                              <TrendingUp className="size-4" />
                            ) : (
                              <TrendingDown className="size-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {tx.counterParty || tx.note || tx.category}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {tx.category}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 text-sm font-semibold",
                              tx.type === "income"
                                ? "text-green-600"
                                : "text-foreground",
                            )}
                          >
                            {tx.type === "income" ? "+" : "−"}
                            {formatCurrency(tx.amount)}
                          </span>
                          <Link
                            href={`/finance/transaction/edit/${tx.id}`}
                            className={cn(
                              "flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-primary transition-colors",
                              isLoading && "pointer-events-none opacity-50",
                            )}
                            data-cy="transaction-edit-button"
                          >
                            {isLoading ? (
                              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            ) : (
                              <Pencil className="size-4" />
                            )}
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
                                      await transactionsRepo.delete(tx.id);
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
