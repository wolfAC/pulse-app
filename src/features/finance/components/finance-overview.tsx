import { Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Level, Row, Stat } from "@/components/ui/plate-parts";
import { useBudgets, useTransactions } from "@/features/finance/hooks/queries";
import { fmt, getCategoryIcon } from "@/features/finance/utils";
import { getLocalMonthKey } from "@/utils/date";
import { isInvestment } from "../utils/investments";
import type { FinanceFilters } from "./finance-filter";
import { monthName } from "./finance-format";
import { SavingsSection } from "./finance-savings";

// Days still to spend in a budget's month, today included. 0 once the month is over, the whole month while it is ahead.
function daysLeftInBudgetMonth(monthKey: string, now = new Date()): number {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return 0;
  const daysInMonth = new Date(y, m, 0).getDate();
  const nowIndex = now.getFullYear() * 12 + now.getMonth();
  const monthIndex = y * 12 + (m - 1);
  if (monthIndex < nowIndex) return 0;
  if (monthIndex > nowIndex) return daysInMonth;
  return daysInMonth - now.getDate() + 1;
}

/** The Budgets tab: the month's budgets, what came in and went out, and the savings goals. */
export function BudgetsOverview({ currentEmail, filters, onAddBudget }: { currentEmail: string; filters: FinanceFilters; onAddBudget: () => void }) {
  const router = useRouter();
  const { budgets } = useBudgets({ userEmail: currentEmail });
  const { transactions } = useTransactions({ userEmail: currentEmail, all: true });
  const { month } = filters;

  const { spent, income, expenses } = useMemo(() => {
    const spent: Record<string, number> = {};
    let income = 0;
    let expenses = 0;
    for (const tx of transactions) {
      if (getLocalMonthKey(new Date(tx.transactionDate)) !== month) continue;
      if (tx.type === "expense") spent[tx.category] = (spent[tx.category] ?? 0) + tx.amount;
      if (isInvestment(tx)) continue;
      if (tx.type === "income") income += tx.amount;
      else expenses += tx.amount;
    }
    return { spent, income, expenses };
  }, [transactions, month]);

  const inMonth = budgets.filter((b) => b.month === month).map((b) => ({ ...b, spent: spent[b.category] ?? 0 }));
  const shown = inMonth.filter((b) => filters.budgets === "all" || (filters.budgets === "over") === b.spent > b.limit);
  const budgeted = shown.reduce((sum, b) => sum + b.limit, 0);
  const saved = income - expenses;

  return (
    <>
      {shown.length === 0 ? (
        inMonth.length > 0 ? (
          <EmptyState icon={Target} title="No budgets match" description="Change the filter to see your budgets." />
        ) : (
          <EmptyState
            icon={Target}
            title="No budgets yet"
            description="Set a monthly limit for a category."
            action={{ label: "Add budget", onClick: onAddBudget, dataCy: "budgets-empty-add" }}
          />
        )
      ) : (
        <Block title={`${monthName(month)} budgets`}>
          {shown.map((b) => {
            const left = b.limit - b.spent;
            const share = b.limit > 0 ? b.spent / b.limit : 0;
            const over = left < 0;
            const days = daysLeftInBudgetMonth(b.month);
            return (
              <Row
                key={b.id}
                data-cy="budget-item"
                icon={getCategoryIcon(b.category).icon}
                title={b.category}
                over={over}
                sub={
                  <span data-cy="budget-daily">
                    {over ? `${fmt(-left)} over` : left === 0 ? "Fully spent" : `${share >= 0.8 ? "Near limit, " : ""}${fmt(left)} left${days > 0 ? `, ${fmt(Math.floor(left / days))} a day` : ""}`}
                  </span>
                }
                value={fmt(b.spent)}
                valueSub={`of ${fmt(b.limit)}`}
                onOpen={() => router.push(`/finance/budget/edit/${b.id}`)}
                openLabel={`Edit ${b.category} budget`}
                openCy="budget-edit-button"
              >
                <Level value={share} over={over} label={`${b.category} budget, ${Math.round(share * 100)} percent spent`} className="mt-2.5 basis-full" />
              </Row>
            );
          })}
        </Block>
      )}

      <div>
        {(transactions.length > 0 || budgets.length > 0) && (
          <Block data-cy="summary-strip" aria-label="Money this month">
            <Stat label="Income" value={fmt(income)} />
            <Stat label="Spent" sub={budgeted > 0 ? `of ${fmt(budgeted)} budgeted` : undefined} value={fmt(expenses)} />
            <Stat label="Saved" value={`${saved < 0 ? "−" : ""}${fmt(Math.abs(saved))}`} />
          </Block>
        )}
        <SavingsSection currentEmail={currentEmail} filter={filters.goals} />
      </div>
    </>
  );
}
