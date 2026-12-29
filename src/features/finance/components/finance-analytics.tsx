"use client";

import { TrendingUp } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Block, Level, Note, Row, Stat } from "@/components/ui/plate-parts";
import { OverviewChart } from "@/features/finance/components/charts/overview-chart";
import { SpendingTrendChart } from "@/features/finance/components/charts/spending-trend-chart";
import { useBudgets, useDebts, useTransactions } from "@/features/finance/hooks/queries";
import { fmt, getCategoryIcon, getLocalMonth } from "@/features/finance/utils";
import { isFixedCommitment } from "@/features/finance/utils/commitments";
import { netViews } from "@/features/finance/utils/debts";
import { isInvestment } from "../utils/investments";
import { monthName } from "./finance-format";

const change = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}% on the month before`;

/** The Analytics tab: two columns on desktop, `safety` under the first chart. */
export default function BudgetAnalytics({ currentEmail, month: selectedMonthKey, safety }: { currentEmail: string; month: string; safety?: ReactNode }) {
  const { transactions } = useTransactions({ userEmail: currentEmail ?? undefined, all: true });
  const hasData = transactions.length > 0;

  const prevMonthKey = useMemo(() => {
    const [y, m] = selectedMonthKey.split("-").map(Number);
    return getLocalMonth(new Date(y, m - 2, 1));
  }, [selectedMonthKey]);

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

  const filterLabel = `${monthName(selectedMonthKey)} ${selectedMonthKey.slice(0, 4)}`;

  // What can still be spent each day of the running month without going over the budgets.
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  const unspent = budgetComparison.reduce((sum, b) => sum + b.limit - b.spent, 0);
  const perDay = selectedMonthKey === getLocalMonth(now) && budgetComparison.length > 0 && unspent > 0 ? Math.floor(unspent / daysLeft) : null;

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-11 lg:[column-span:all]">
      <div className="contents lg:block">
        <Block title="Income and expenses">
          <OverviewChart transactions={transactions} />
        </Block>
        <div className="order-1">{safety}</div>
      </div>

      <div className="contents lg:block">
        {perDay !== null && (
          <Note className="mt-5 lg:mt-3.5" title={<span className="flex gap-2.5"><TrendingUp aria-hidden="true" className="mt-0.5 size-5 shrink-0" />You can spend {fmt(perDay)} a day until the month ends.</span>}>
            Forecast from your budgets
          </Note>
        )}

        <div className="order-2">
          <Block title="Spending by day">
            <SpendingTrendChart transactions={selectedMonthTransactions} />
          </Block>

          {hasData && (
            <Block title={`${monthName(selectedMonthKey)} so far`}>
              <Stat label="Spending" sub={change(stats.expenseChange)} value={fmt(stats.thisMonthExpenses)} />
              <Stat label="Income" sub={change(stats.incomeChange)} value={fmt(stats.thisMonthIncome)} />
              <Stat label="Saved" sub={`${Math.round(stats.savingsRate)}% of income`} value={`${stats.saved < 0 ? "−" : ""}${fmt(Math.abs(stats.saved))}`} level={stats.savingsRate / 100} />
            </Block>
          )}

          <Block title="Spending by category">
            {categoryData.length === 0 && <p className="py-2 text-muted-foreground">No expense data for {filterLabel}.</p>}
            {categoryData.map((c) => (
              <Row key={c.category} icon={getCategoryIcon(c.category).icon} title={c.category} value={fmt(c.amount)} level={c.amount / categoryData[0].amount} />
            ))}
          </Block>

          <Block title="Budget vs actual" data-cy="budget-vs-actual">
            {budgetComparison.length === 0 && <p className="py-2 text-muted-foreground">No budgets set for {filterLabel}.</p>}
            {budgetComparison.map((b) => {
              const over = b.spent > b.limit;
              return (
                <Row key={b.category} title={b.category} over={over} value={`${fmt(b.spent)} / ${fmt(b.limit)}`}>
                  <Level value={b.limit > 0 ? b.spent / b.limit : 0} over={over} className="mt-2.5 basis-full" />
                </Row>
              );
            })}
          </Block>

          {commitments.total > 0 && (
            <Block title="Fixed commitments" data-cy="fixed-commitments">
              <p className="pb-1 text-[0.9375rem] text-muted-foreground">EMIs, loans and recurring payments in {filterLabel}</p>
              <Stat label="Total" value={<span data-cy="fixed-total">{fmt(commitments.total)}</span>} />
              <Stat label="Of your spending" value={<span data-cy="fixed-share">{commitments.sharePct}%</span>} />
              <Stat label="Income left after" value={<span data-cy="fixed-left" className={commitments.left < 0 ? "text-destructive" : undefined}>{fmt(commitments.left)}</span>} />
              {commitments.items.map(([name, amount]) => (
                <Row key={name} data-cy="fixed-item" title={name} value={fmt(amount)} />
              ))}
            </Block>
          )}

          {showNet && (
            <Block title="After shared expenses" data-cy="shared-card">
              <p className="pb-1 text-[0.9375rem] text-muted-foreground">
                {filterLabel} without what friends owe you or money that was only passed along. Bank totals are unchanged.
              </p>
              <Stat label="Your spending" sub={`of ${fmt(net.grossExpense)} paid out`} value={<span data-cy="shared-net-spending">{fmt(net.netSpending)}</span>} />
              <Stat label="Your income" sub={`of ${fmt(net.grossIncome)} received`} value={<span data-cy="shared-net-income">{fmt(net.netIncome)}</span>} />
              {net.shared.map((e) => (
                <Row key={e.expenseId} data-cy="shared-row" title={e.title} sub={`Others owe ${fmt(e.othersShare)} (${fmt(e.received)} back), your share ${fmt(e.yourNet)}`} value={fmt(e.amount)} />
              ))}
            </Block>
          )}
        </div>
      </div>
    </div>
  );
}
