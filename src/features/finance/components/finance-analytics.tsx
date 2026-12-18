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
import { isInvestment } from "../utils/investments";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryPieChart } from "@/features/finance/components/charts/category-pie-chart";
import { OverviewChart } from "@/features/finance/components/charts/overview-chart";
import { SpendingTrendChart } from "@/features/finance/components/charts/spending-trend-chart";
import { isFixedCommitment } from "@/features/finance/utils/commitments";
import { fmt, fmtCompact, getLocalMonth } from "@/features/finance/utils";
import { useBudgets, useDebts, useTransactions } from "@/features/finance/hooks/queries";
import { netViews } from "@/features/finance/utils/debts";
import { MONTH_NAMES } from "@/lib/constants/app.constants";
import { cn } from "@/lib/utils";
import { Landmark, PiggyBank, TrendingDown, TrendingUp, Users, Wallet } from "lucide-react";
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
  // With no transactions at all there is nothing to filter or summarise.
  const hasData = allTransactions.length > 0;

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

    // Spending leaves out what went into savings and investments: that is saved.
    const sum = (txs: typeof transactions, type: "income" | "expense") =>
      txs.filter((t) => t.type === type && !isInvestment(t)).reduce((s, t) => s + t.amount, 0);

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

  // EMIs, loans and recurring payments for the month, so "what is left to spend" is clearer.
  const commitments = useMemo(() => {
    const fixed = selectedMonthTransactions.filter(isFixedCommitment);
    const total = fixed.reduce((s, t) => s + t.amount, 0);
    const byPayee = new Map<string, number>();
    fixed.forEach((t) => {
      const name = t.counterParty?.trim() || t.category;
      byPayee.set(name, (byPayee.get(name) ?? 0) + t.amount);
    });
    return {
      total,
      items: [...byPayee.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sharePct: stats.thisMonthExpenses > 0 ? Math.round((total / stats.thisMonthExpenses) * 100) : 0,
      left: stats.thisMonthIncome - total,
    };
  }, [selectedMonthTransactions, stats.thisMonthExpenses, stats.thisMonthIncome]);

  // Shared expenses and money that was only passed along (a friend paying back, money lent or borrowed).
  const { debts } = useDebts(currentEmail);
  const net = useMemo(() => netViews(selectedMonthTransactions, debts, transactions), [selectedMonthTransactions, debts, transactions]);
  const showNet = net.shared.length > 0 || net.lentOut > 0 || net.repaymentsReceived > 0 || net.borrowedIn > 0;

  const topCategories = categoryData.slice(0, 5);
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── Summary ────────────────────────────────────────────────────────── */}
      {hasData && <SummaryStrip {...stats} />}

      {/* ── Filters ───────────────────────────────────────────────────────── */}
      {hasData && (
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
      )}

      {/* ── Fixed commitments ─────────────────────────────────────────────── */}
      {commitments.total > 0 && (
        <Card data-cy="fixed-commitments">
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight flex items-center gap-2">
              <Landmark aria-hidden="true" className="size-4" /> Fixed commitments
            </CardTitle>
            <CardDescription>EMIs, loans and recurring payments in {filterLabel}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="font-semibold" data-cy="fixed-total">{fmt(commitments.total)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Of your spending</p>
                <p className="font-semibold" data-cy="fixed-share">{commitments.sharePct}%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Income left after</p>
                <p className={cn("font-semibold", commitments.left < 0 && "text-destructive")} data-cy="fixed-left">{fmt(commitments.left)}</p>
              </div>
            </div>
            <ul className="space-y-1 text-sm">
              {commitments.items.map(([name, amount]) => (
                <li key={name} className="flex justify-between gap-3" data-cy="fixed-item">
                  <span className="truncate text-muted-foreground">{name}</span>
                  <span className="font-medium">{fmt(amount)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* ── Shared expenses ───────────────────────────────────────────────── */}
      {showNet && (
        <Card data-cy="shared-card">
          <CardHeader>
            <CardTitle className="text-[0.9375rem] font-semibold tracking-tight flex items-center gap-2">
              <Users aria-hidden="true" className="size-4" /> After shared expenses
            </CardTitle>
            <CardDescription>
              {filterLabel} without what friends owe you or money that was only passed along. Bank totals above are unchanged.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Your spending</p>
                <p className="font-semibold" data-cy="shared-net-spending">{fmt(net.netSpending)}</p>
                <p className="text-xs text-muted-foreground">of {fmt(net.grossExpense)} paid out</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Your income</p>
                <p className="font-semibold" data-cy="shared-net-income">{fmt(net.netIncome)}</p>
                <p className="text-xs text-muted-foreground">of {fmt(net.grossIncome)} received</p>
              </div>
            </div>
            {net.shared.length > 0 && (
              <ul className="divide-y text-sm">
                {net.shared.map((e) => (
                  <li key={e.expenseId} className="py-2 space-y-0.5" data-cy="shared-row">
                    <div className="flex justify-between gap-3">
                      <span className="truncate font-medium">{e.title}</span>
                      <span className="shrink-0">{fmt(e.amount)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Others owe {fmt(e.othersShare)} ({fmt(e.received)} back) · your share {fmt(e.yourNet)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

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
                    <div className="flex size-8 items-center justify-center rounded-xl bg-foreground/6 text-sm font-medium tabular-nums text-muted-foreground shrink-0">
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
