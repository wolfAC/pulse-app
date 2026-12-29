"use client";

import { toLocalDateKey } from "@/utils/date-key";
import { Transaction } from "@/db/entities";
import { fmt } from "@/features/finance/utils";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

export function SpendingTrendChart({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const data = useMemo(() => {
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (29 - i));
      const dateStr = toLocalDateKey(d);
      const label = d.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      });
      const amount = transactions
        .filter((t) => {
          const txDate = toLocalDateKey(new Date(t.transactionDate));
          return t.type === "expense" && txDate === dateStr;
        })
        .reduce((s, t) => s + t.amount, 0);
      return { date: dateStr, label, amount };
    });
  }, [transactions]);

  return (
    <>
      <ResponsiveContainer width="100%" height={120}>
        <AreaChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" hide />
          <Tooltip
            contentStyle={{ backgroundColor: "var(--popover)", border: 0, fontSize: "13px" }}
            labelStyle={{ color: "var(--popover-foreground)" }}
            itemStyle={{ color: "var(--popover-foreground)" }}
            formatter={(value: number) => [fmt(value), "Spending"]}
          />
          <Area type="linear" dataKey="amount" stroke="var(--level)" strokeWidth={5} strokeLinejoin="miter" fill="var(--tint)" fillOpacity={1} dot={false} activeDot={{ r: 5, strokeWidth: 0, fill: "var(--level)" }} />
        </AreaChart>
      </ResponsiveContainer>
      <div className="flex justify-between pt-1 text-[0.8125rem] text-muted-foreground">
        <span>{data[0].label}</span>
        <span>{data[data.length - 1].label}</span>
      </div>
    </>
  );
}
