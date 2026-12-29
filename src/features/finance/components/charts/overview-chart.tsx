"use client";

import { getLocalMonthKey } from "@/utils/date";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  XAxis,
  Tooltip,
} from "recharts";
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

  const key = (label: string, color: string) => (
    <span className="flex items-center gap-2">
      <i aria-hidden="true" className={`size-3 ${color}`} />
      {label}
    </span>
  );

  return (
    <>
      <ResponsiveContainer width="100%" height={150}>
        <BarChart data={data} barGap={2} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} />
          <Tooltip
            cursor={{ fill: "var(--tint)" }}
            contentStyle={{ backgroundColor: "var(--popover)", border: 0, fontSize: "13px" }}
            labelStyle={{ color: "var(--popover-foreground)" }}
            itemStyle={{ color: "var(--popover-foreground)" }}
            formatter={(value: number, name: string) => [fmt(value), name]}
          />
          <Bar dataKey="income" name="Income" fill="var(--plate-rest)" />
          <Bar dataKey="expenses" name="Expenses" fill="var(--foreground)" />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex gap-4 pt-1 text-[0.9375rem] text-muted-foreground">
        {key("Income", "bg-plate-rest")}
        {key("Expenses", "bg-foreground")}
      </div>
    </>
  );
}
