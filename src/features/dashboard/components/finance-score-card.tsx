"use client";

import { useRouter } from "next/navigation";

import { Level, Row, Stat } from "@/components/ui/plate-parts";
import { Skeleton } from "@/components/ui/skeleton";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { useBudgets } from "@/features/finance/hooks/queries";
import { useFinanceStats } from "@/features/finance/hooks/useFinanceStats";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";

export function FinanceScoreCard() {
  const router = useRouter();
  const currentEmail = useCurrentEmail();
  const { stats, isLoading } = useFinanceStats(currentEmail);
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const { budgets } = useBudgets({ userEmail: currentEmail, month: monthKey });

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", notation: "compact", maximumFractionDigits: 1 }).format(n);

  if (isLoading) return <Skeleton data-cy="finance-score-card" className="my-3 h-24 w-full" aria-busy="true" />;
  if (!stats) {
    return (
      <div data-cy="finance-score-card">
        <Row title="Spending" sub="Add a transaction to see how this month is going." onOpen={() => router.push("/finance/transaction/add")} openLabel="Add transaction" />
      </div>
    );
  }

  const month = now.toLocaleDateString("en-GB", { month: "long" });
  const utilization = stats.currentMonth.budgetUtilization;
  // What went into savings and investments is kept, so it is shown on its own and not as spent.
  const invested = stats.currentMonth.invested ?? 0;
  const spent = stats.currentMonth.totalExpense - invested;
  const income = stats.currentMonth.totalIncome;
  const saved = Math.max(0, income - spent);
  const rate = stats.currentMonth.savingsRate;

  const budgetTotal = budgets.reduce((sum, b) => sum + b.limit, 0);
  // The worker only reports the percentage, so what the budgets have used is rebuilt from it.
  const left = budgetTotal - (budgetTotal * utilization) / 100;
  const daysToGo = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();

  return (
    <div data-cy="finance-score-card">
      <Stat
        label="Savings rate"
        sub={
          <>
            <span className="block">
              Income {money(income)}, spent {money(spent)}
              {invested > 0 && <span data-cy="finance-score-invested">, invested {money(invested)}</span>}
            </span>
            <span className="block">Saved {money(saved)} in {month}</span>
            <AskAiLink domain="finance" question="Why is my savings rate changing?" />
          </>
        }
        value={`${rate}%`}
        level={rate / 100}
      />
      {budgetTotal > 0 ? (
        <Row
          title="Left this month"
          sub={
            <>
              <span data-cy="finance-score-status">{utilization >= 80 ? "Near limit" : "On track"}</span>, {daysToGo} {daysToGo === 1 ? "day" : "days"} to go
            </>
          }
          value={<span data-cy="finance-score-left">{money(left)}</span>}
          valueSub={`of ${money(budgetTotal)}`}
          onOpen={() => router.push("/finance")}
        >
          <Level value={utilization / 100} over={utilization > 100} label={`Budget ${utilization} percent used`} className="mt-2.5 basis-full" />
        </Row>
      ) : (
        <Row title="Set a budget" sub={`No limit for ${month} yet`} onOpen={() => router.push("/finance/budget/add")} />
      )}
    </div>
  );
}
