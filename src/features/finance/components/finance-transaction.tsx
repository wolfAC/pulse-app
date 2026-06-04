"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WK_LABELS } from "@/features/finance/constants";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { cn } from "@/lib/utils";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { RootState } from "@/store/index";
import { getLocalMonthKey } from "@/utils/date";
import { computeWeeklyBars, formatFinanceDate } from "@/utils/finance";
import {
  formatINR as formatCurrency,
  formatINRCompact as formatCurrencyCompact,
} from "@/utils/formatters";
import {
  Download,
  Filter,
  Pencil,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  CreditCard,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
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
      color: "text-green-600",
      bgColor: "bg-green-500/10",
      iconColor: "text-green-500",
    },
    {
      icon: TrendingDown,
      label: "Expenses",
      value: formatCurrencyCompact(expenses),
      color: "text-destructive",
      bgColor: "bg-orange-500/10",
      iconColor: "text-orange-500",
    },
    {
      icon: Wallet,
      label: "Net",
      value: (net >= 0 ? "+" : "−") + formatCurrencyCompact(Math.abs(net)),
      color: net >= 0 ? "text-green-600" : "text-destructive",
      bgColor: net >= 0 ? "bg-emerald-500/10" : "bg-destructive/10",
      iconColor: net >= 0 ? "text-emerald-500" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border">
          {cells.map(
            ({ icon: Icon, label, value, color, bgColor, iconColor }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center gap-1 p-3 text-center"
              >
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-lg",
                    bgColor,
                  )}
                >
                  <Icon className={cn("size-3.5", iconColor)} />
                </div>
                <p className="text-[11px] text-muted-foreground leading-none">
                  {label}
                </p>
                <p className={cn("text-base font-bold leading-tight", color)}>
                  {value}
                </p>
              </div>
            ),
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TransactionsSection({
  viewMode,
  currentEmail,
  onImportTransaction,
  onAddTransaction,
}: TransactionsSectionProps) {
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const { transactions } = useTransactions({
    userEmail: currentEmail,
  });
  const isMobile = useIsMobile();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // ── Month filter state ─────────────────────────────────────────────────────
  const [selectedYear, setSelectedYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().getMonth(),
  );

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  // ── Filtering ──────────────────────────────────────────────────────────────
  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    transactions.forEach((tx) => cats.add(tx.category));
    return Array.from(cats).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return transactions.filter((tx) => {
      const matchMonth =
        getLocalMonthKey(new Date(tx.createdAt)) === selectedMonthKey;
      const matchSearch =
        (tx.note ?? "").toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.counterParty ?? "").toLowerCase().includes(q);
      const matchType = typeFilter === "all" || tx.type === typeFilter;
      const matchCat =
        categoryFilter === "all" || tx.category === categoryFilter;
      return matchMonth && matchSearch && matchType && matchCat;
    });
  }, [transactions, search, typeFilter, categoryFilter, selectedMonthKey]);

  const totals = useMemo(() => {
    const income = filtered
      .filter((tx) => tx.type === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    const expenses = filtered
      .filter((tx) => tx.type === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    return { income, expenses, net: income - expenses };
  }, [filtered]);

  // ── Weekly bars ────────────────────────────────────────────────────────────
  const weeklyBars = useMemo(() => computeWeeklyBars(filtered), [filtered]);

  const incomeTxCount = filtered.filter((tx) => tx.type === "income").length;
  const expenseTxCount = filtered.filter((tx) => tx.type === "expense").length;

  return (
    <div className="space-y-4">
      {/* ── Summary ───────────────────────────────────────────────────────── */}
      {isMobile ? (
        <SummaryStrip {...totals} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {/* Income card */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-green-500/10">
                  <TrendingUp className="size-4 text-green-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total income</p>
                  <p className="text-lg font-semibold text-green-600 leading-tight">
                    +{formatCurrency(totals.income)}
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.income.map((fill, i) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col justify-end h-full"
                  >
                    <div
                      className="w-full rounded-sm bg-green-500/10"
                      style={{ height: `${(1 - fill) * 100}%` }}
                    />
                    <div
                      className="w-full rounded-sm bg-green-500"
                      style={{ height: `${fill * 100}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {incomeTxCount} income transaction
                {incomeTxCount !== 1 ? "s" : ""}
              </p>
            </CardContent>
          </Card>

          {/* Expenses card */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-orange-500/10">
                  <TrendingDown className="size-4 text-orange-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Total expenses
                  </p>
                  <p className="text-lg font-semibold text-destructive leading-tight">
                    -{formatCurrency(totals.expenses)}
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.expenses.map((fill, i) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col justify-end h-full"
                  >
                    <div
                      className="w-full rounded-sm bg-orange-500/10"
                      style={{ height: `${(1 - fill) * 100}%` }}
                    />
                    <div
                      className="w-full rounded-sm bg-orange-500"
                      style={{ height: `${fill * 100}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {expenseTxCount} expense transaction
                {expenseTxCount !== 1 ? "s" : ""}
              </p>
            </CardContent>
          </Card>

          {/* Net balance card — bar colour per week */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    "flex size-9 items-center justify-center rounded-xl",
                    totals.net >= 0 ? "bg-emerald-500/10" : "bg-destructive/10",
                  )}
                >
                  <Wallet
                    className={cn(
                      "size-4",
                      totals.net >= 0 ? "text-emerald-500" : "text-destructive",
                    )}
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Net balance</p>
                  <p
                    className={cn(
                      "text-lg font-semibold leading-tight",
                      totals.net >= 0 ? "text-green-600" : "text-destructive",
                    )}
                  >
                    {totals.net >= 0 ? "+" : ""}
                    {formatCurrency(totals.net)}
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.net.map((fill, i) => {
                  const isPos = weeklyBars.netRaw[i] >= 0;
                  return (
                    <div
                      key={i}
                      className="flex-1 flex flex-col justify-end h-full"
                    >
                      <div
                        className={cn(
                          "w-full rounded-sm",
                          isPos ? "bg-emerald-500/10" : "bg-destructive/10",
                        )}
                        style={{ height: `${(1 - fill) * 100}%` }}
                      />
                      <div
                        className={cn(
                          "w-full rounded-sm",
                          isPos ? "bg-emerald-500" : "bg-destructive",
                        )}
                        style={{ height: `${fill * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {filtered.length} total transaction
                {filtered.length !== 1 ? "s" : ""}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Search / Type / Category Filters ─────────────────────────────── */}
      <Card>
        <CardHeader className="flex justify-between items-center">
          <CardTitle>Filter Transactions</CardTitle>
          <Badge
            variant="secondary"
            className="text-xs shrink-0 h-7 px-3 flex items-center"
          >
            {filtered.length} Transactions
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                data-cy="finance-transaction-search"
                placeholder="Search note, category, merchant…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Filter Group: Category, Month, Year */}
            <div className="flex flex-nowrap items-center gap-2 w-full">
              <Select
                data-cy="finance-category-filter"
                value={categoryFilter}
                onValueChange={setCategoryFilter}
              >
                <SelectTrigger className="flex-1 h-8 text-sm">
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

              {/* Divider — desktop only */}
              <div className="hidden lg:block h-5 w-px bg-border shrink-0" />

              <div className="flex items-center gap-2">
                <Select
                  value={String(selectedYear)}
                  onValueChange={(val) => setSelectedYear(Number(val))}
                >
                  <SelectTrigger className="w-24 h-9 text-sm">
                    <SelectValue placeholder="Year" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 5 }, (_, i) => {
                      const year = new Date().getFullYear() - i;
                      return (
                        <SelectItem key={year} value={String(year)}>
                          {year}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>

                <Select
                  value={String(selectedMonth)}
                  onValueChange={(val) => setSelectedMonth(Number(val))}
                >
                  <SelectTrigger className="w-24 h-9 text-sm">
                    <SelectValue placeholder="Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.map((month, i) => (
                      <SelectItem key={month} value={String(i)}>
                        {month}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Type filter */}
            <Select
              data-cy="finance-type-filter"
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as "all" | TransactionType)}
            >
              <SelectTrigger className="w-full lg:w-36">
                <Filter className="mr-2 h-4 w-4 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* ── Transaction List ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Transaction History</CardTitle>
            </div>
              <FeatureGate feature={PREMIUM_FEATURES.PDF_IMPORT}>
                <Button size="sm" variant="outline" onClick={onImportTransaction}>
                  <Download className="mr-1 h-3.5 w-3.5" />
                  Import
                </Button>
              </FeatureGate>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No transactions found"
              description={`No transactions found for ${filterLabel}. Adjust filters or add a new transaction to your history.`}
              action={{
                label: "Add Transaction",
                onClick: onAddTransaction,
              }}
            />
          ) : (
            <div
              className={cn(
                "space-y-2",
                viewMode === "grid" &&
                  "sm:grid sm:grid-cols-2 sm:gap-2 sm:space-y-0",
              )}
            >
              {filtered.map((tx) => (
                <div
                  key={tx.id}
                  data-cy="transaction-item"
                  className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/50"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      tx.type === "income"
                        ? "bg-green-100 text-green-600"
                        : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {tx.type === "income" ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {tx.counterParty || tx.note || tx.category}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tx.category} · {formatFinanceDate(tx.createdAt)}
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
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-primary transition-colors",
                      isLoading && "pointer-events-none opacity-50",
                    )}
                    data-cy="transaction-edit-button"
                  >
                    {isLoading ? (
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <Pencil className="h-3.5 w-3.5" />
                    )}
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    data-cy="transaction-delete-button"
                    onClick={async () => {
                      if (!tx.id) return;
                      await transactionsRepo.delete(tx.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
