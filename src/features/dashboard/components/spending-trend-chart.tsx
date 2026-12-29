"use client";

import { useMemo } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";

import { Block } from "@/components/ui/plate-parts";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { useTransactions } from "@/features/finance/hooks/queries";
import { fmt } from "@/features/finance/utils";
import { isInvestment } from "@/features/finance/utils/investments";
import { useCurrentEmail } from "@/hooks/use-auth-email";

export function SpendingTrendChart() {
  // The whole history (not a capped page), so every month in the chart is complete.
  const { transactions } = useTransactions({ userEmail: useCurrentEmail(), all: true });

  const { data, totalIncome } = useMemo(() => {
    const data = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      // By the transaction's own date: imported and back-dated ones belong to their month.
      const inMonth = transactions.filter((tx) => (tx.transactionDate || new Date(tx.createdAt).toISOString()).slice(0, 7) === month);
      return {
        name: d.toLocaleString("en-GB", { month: "short" }),
        income: inMonth.filter((tx) => tx.type === "income").reduce((s, tx) => s + tx.amount, 0),
        // Money put into savings and investments is kept, not spent.
        expenses: inMonth.filter((tx) => tx.type === "expense" && !isInvestment(tx)).reduce((s, tx) => s + tx.amount, 0),
      };
    });
    return { data, totalIncome: data.reduce((s, d) => s + d.income, 0) };
  }, [transactions]);

  const empty = data.every((d) => !d.income && !d.expenses);

  return (
    <Block title="Income and expenses" action={<AskAiLink domain="finance" question="Why is my spending changing?" />} data-cy="spending-trend-chart">
      <p className="text-[0.9375rem] text-muted-foreground">
        {empty ? "Shows once you add a payment" : `${fmt(totalIncome)} came in over 6 months`}
      </p>
      {!empty && (
        <>
          <div className="h-44 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} barGap={2}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} />
                <Tooltip
                  cursor={{ fill: "var(--tint)" }}
                  formatter={(value: number) => fmt(value)}
                  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: 0, color: "var(--popover-foreground)" }}
                  labelStyle={{ color: "var(--popover-foreground)" }}
                />
                <Bar dataKey="income" name="Income" fill="var(--plate-rest)" />
                <Bar dataKey="expenses" name="Expenses" fill="var(--foreground)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-4 text-[0.8125rem] text-muted-foreground" aria-hidden="true">
            <span className="flex items-center gap-1.5"><i className="size-3 bg-plate-rest" />Income</span>
            <span className="flex items-center gap-1.5"><i className="size-3 bg-foreground" />Expenses</span>
          </div>
        </>
      )}
    </Block>
  );
}
