"use client";

import { getLocalMonthKey } from "@/utils/date";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { INCOME_COLOR, EXPENSE_COLOR } from "@/features/finance/constants";
import { Transaction } from "@/db/entities";
import { fmt } from "@/features/finance/utils";

export function OverviewChart({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const data = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const now = new Date();
      // From the 1st, so a 31st never skips a shorter month.
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);

      const month = getLocalMonthKey(d);

      const label = d.toLocaleString("en-IN", {
        month: "short",
      });

      const monthTx = transactions.filter((t) => {
        const txMonth = getLocalMonthKey(t.transactionDate);

        return txMonth === month;
      });

      return {
        month: label,

        income: monthTx
          .filter((t) => t.type === "income")
          .reduce((s, t) => s + t.amount, 0),

        expenses: monthTx
          .filter((t) => t.type === "expense")
          .reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [transactions]);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} barGap={4}>
        <defs>
          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={INCOME_COLOR} stopOpacity={1} />
            <stop offset="100%" stopColor={INCOME_COLOR} stopOpacity={0.7} />
          </linearGradient>
          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={EXPENSE_COLOR} stopOpacity={1} />
            <stop offset="100%" stopColor={EXPENSE_COLOR} stopOpacity={0.7} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "12px",
            boxShadow: "var(--elevation-float)",
            fontSize: "12px",
          }}
          labelStyle={{ color: "var(--popover-foreground)" }}
          itemStyle={{ color: "var(--popover-foreground)" }}
          formatter={(value: number, name: string) => [
            fmt(value),
            name === "income" ? "Income" : "Expenses",
          ]}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          formatter={(value) => (
            <span style={{ color: "var(--foreground)", fontSize: "12px" }}>
              {value === "income" ? "Income" : "Expenses"}
            </span>
          )}
        />
        <Bar
          dataKey="income"
          name="income"
          fill="url(#incomeGrad)"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
        <Bar
          dataKey="expenses"
          name="expenses"
          fill="url(#expenseGrad)"
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
