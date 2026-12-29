"use client";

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
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));

      const month = d.toISOString().slice(0, 7);

      const label = d.toLocaleString("en-IN", {
        month: "short",
      });

      const monthTx = transactions.filter((t) => {
        const txMonth = new Date(t.createdAt).toISOString().slice(0, 7);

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
