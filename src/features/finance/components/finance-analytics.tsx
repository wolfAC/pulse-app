"use client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryPieChart } from "@/features/finance/components/charts/category-pie-chart";
import { OverviewChart } from "@/features/finance/components/charts/overview-chart";
import { SpendingTrendChart } from "@/features/finance/components/charts/spending-trend-chart";
import { fmt, fmtCompact, getLocalMonth } from "@/features/finance/utils";
import { useBudgets, useTransactions } from "@/features/finance/hooks/queries";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { cn } from "@/lib/utils";
import { PiggyBank, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

// ─── Summary strip (mobile) ───────────────────────────────────────────────────
function SummaryStrip({
  thisMonthExpenses,
  thisMonthIncome,
  expenseChange,
  incomeChange,
  savingsRate,
  saved,
}: {
  thisMonthExpenses: number;
  thisMonthIncome: number;
  expenseChange: number;
  incomeChange: number;
  savingsRate: number;
  saved: number;
}) {
  const cells = [
    {
      icon: TrendingDown,
      label: "Spending",
      value: fmtCompact(thisMonthExpenses),
      sub: `${expenseChange > 0 ? "+" : ""}${expenseChange.toFixed(1)}% vs prev`,
      iconColor: "text-destructive",
      subColor: expenseChange <= 0 ? "text-success" : "text-destructive",
    },
    {
      icon: TrendingUp,
      label: "Income",
      value: fmtCompact(thisMonthIncome),
      sub: `${incomeChange > 0 ? "+" : ""}${incomeChange.toFixed(1)}% vs prev`,
      iconColor: "text-success",
      subColor: incomeChange >= 0 ? "text-success" : "text-destructive",
    },
    {
      icon: PiggyBank,
      label: "Saved",
      value: fmtCompact(Math.abs(saved)),
      sub: `${Math.round(savingsRate)}% rate`,
      iconColor: saved >= 0 ? "text-success" : "text-destructive",
      subColor: "text-muted-foreground",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3">
          {cells.map(({ icon: Icon, label, value, sub, iconColor, subColor }, index) => (
            <div
              key={label}
              className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
            >
              {index > 0 && (
                <span
                  aria-hidden
                  className="absolute inset-y-[15%] left-0 w-px bg-border"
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
              <p className={cn("text-[11px] tabular-nums leading-none mt-0.5", subColor)}>
                {sub}
              </p>
            </div>
          ))}
        </div>
        <div className="px-4 pb-3 pt-1">
          <Progress
            value={Math.max(0, Math.min(savingsRate, 100))}
            className={cn("h-1.5", savingsRate < 0 && "[&>div]:bg-destructive")}
          />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function BudgetAnalytics({
  currentEmail,
}: {
  currentEmail: string;
}) {
  const { transactions: allTransactions } = useTransactions({
    userEmail: currentEmail ?? undefined,
    all: true,
  });

  const transactions = useMemo(() => allTransactions, [allTransactions]);

  // ── Filter state ──────────────────────────────────────────────────────────
  const [selectedYear, setSelectedYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().getMonth(),
  );

  const handleFilterChange = useCallback((year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  }, []);

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;

  const prevMonthKey = useMemo(() => {
    const d = new Date(selectedYear, selectedMonth - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [selectedYear, selectedMonth]);

  // ── Compute stats for the selected month ──────────────────────────────────
  const stats = useMemo(() => {
    const thisMonthTx = transactions.filter(
      (t) => getLocalMonth(new Date(t.transactionDate)) === selectedMonthKey,
    );
    const lastMonthTx = transactions.filter(
      (t) => getLocalMonth(new Date(t.transactionDate)) === prevMonthKey,
    );

    const sum = (txs: typeof transactions, type: "income" | "expense") =>
      txs.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

    const thisMonthExpenses = sum(thisMonthTx, "expense");
    const lastMonthExpenses = sum(lastMonthTx, "expense");
    const thisMonthIncome = sum(thisMonthTx, "income");
    const lastMonthIncome = sum(lastMonthTx, "income");

    const expenseChange =
      lastMonthExpenses > 0
        ? ((thisMonthExpenses - lastMonthExpenses) / lastMonthExpenses) * 100
        : 0;
    const incomeChange =
      lastMonthIncome > 0
        ? ((thisMonthIncome - lastMonthIncome) / lastMonthIncome) * 100
        : 0;
    const avgTransaction =
      thisMonthTx.length > 0
        ? thisMonthTx.reduce((s, t) => s + t.amount, 0) / thisMonthTx.length
        : 0;
    const savingsRate =
      thisMonthIncome > 0
        ? ((thisMonthIncome - thisMonthExpenses) / thisMonthIncome) * 100
        : 0;

    return {
      thisMonthExpenses,
      thisMonthIncome,
      expenseChange,
      incomeChange,
      avgTransaction,
      transactionCount: thisMonthTx.length,
      savingsRate,
      saved: thisMonthIncome - thisMonthExpenses,
    };
  }, [transactions, selectedMonthKey, prevMonthKey]);

  // ── Category breakdown ────────────────────────────────────────────────────
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    transactions
      .filter(
        (t) =>
          t.type === "expense" &&
          getLocalMonth(new Date(t.transactionDate)) === selectedMonthKey,
      )
      .forEach((t) => {
        map[t.category] = (map[t.category] ?? 0) + t.amount;
      });
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, selectedMonthKey]);

  const selectedMonthTransactions = useMemo(
    () =>
      transactions.filter(
        (t) => getLocalMonth(new Date(t.transactionDate)) === selectedMonthKey,
      ),
    [transactions, selectedMonthKey],
  );

  // ── Budget vs actual for the selected month ────────────────────────────────
  const { budgets: selectedMonthBudgets } = useBudgets({
    userEmail: currentEmail,
    month: selectedMonthKey,
  });

  const budgetComparison = useMemo(() => {
    const spentByCategory = new Map(categoryData.map((c) => [c.category, c.amount]));
    return selectedMonthBudgets
      .map((b) => ({
        category: b.category,
        limit: b.limit,
        spent: spentByCategory.get(b.category) ?? 0,
      }))
      .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
  }, [selectedMonthBudgets, categoryData]);

  const topCategories = categoryData.slice(0, 5);
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── Summary ────────────────────────────────────────────────────────── */}
      <SummaryStrip {...stats} />

      {/* ── Filters ───────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <DateFilter
          value={selectedMonthKey}
          onChange={(v) => {
            const [y, m] = v.split("-").map(Number);
            handleFilterChange(y, m - 1);
          }}
          variant="month"
          dataCy="analytics-month-filter"
          fitContent
        />
      </div>

      {/* ── Budget vs Actual ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Budget vs Actual</CardTitle>
          <CardDescription>
            How your spending compares to budgets set for {filterLabel}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {budgetComparison.length === 0 ? (
            <EmptyState
              icon={Wallet}
              bordered={false}
              title="No budgets set"
              description={`No budgets set for ${filterLabel}. Create a budget to track your spending against a limit.`}
              className="py-6"
            />
          ) : (
            <div className="space-y-4">
              {budgetComparison.map((b) => {
                const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
                const over = pct > 100;
                return (
                  <div key={b.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{b.category}</span>
                      <span className={cn("tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>
                        {fmt(b.spent)} / {fmt(b.limit)}
                      </span>
                    </div>
                    <Progress
                      value={Math.min(pct, 100)}
                      className={cn("h-2", over && "[&>div]:bg-destructive")}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Charts Row 1 ───────────────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Income vs Expenses</CardTitle>
            <CardDescription>
              6-month comparison of your cash flow
            </CardDescription>
          </CardHeader>
          <CardContent>
            <OverviewChart transactions={transactions} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Spending by Category</CardTitle>
            <CardDescription>
              Where your money went in {filterLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryPieChart data={categoryData} />
          </CardContent>
        </Card>
      </div>

      {/* ── Charts Row 2 ───────────────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Spending Trend</CardTitle>
            <CardDescription>Daily pattern for {filterLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <SpendingTrendChart transactions={selectedMonthTransactions} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Top Spending Categories</CardTitle>
            <CardDescription>Biggest areas in {filterLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {topCategories.length === 0 ? (
                <EmptyState
                  icon={TrendingDown}
                  bordered={false}
                  title="No expense data"
                  description={`No expense data for ${filterLabel}. Log a transaction to see your top categories.`}
                  className="py-6"
                />
              ) : (
                topCategories.map((cat, index) => (
                  <div key={cat.category} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-foreground/[0.06] text-sm font-medium tabular-nums text-muted-foreground shrink-0">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {cat.category}
                      </p>
                    </div>
                    <div className="text-right text-sm font-semibold tabular-nums text-foreground shrink-0">
                      {fmt(cat.amount)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
