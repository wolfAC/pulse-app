"use client";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import { BarChart3, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SpendingTrendChartProps } from "../types";
import { fmt } from "@/features/finance/utils";

export function SpendingTrendChart({ currentEmail }: SpendingTrendChartProps) {
  const { transactions: allTransactions } = useTransactions({
    userEmail: currentEmail,
  });

  const { data, totalIncome } = useMemo(() => {
    // Build last 6 months
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (5 - i));
      return d.toISOString().slice(0, 7);
    });

    const data = months.map((month) => {
      const monthTx = allTransactions.filter((tx) => {
        const txMonth = new Date(tx.createdAt).toISOString().slice(0, 7);

        return txMonth === month;
      });
      const income = monthTx
        .filter((tx) => tx.type === "income")
        .reduce((s, tx) => s + tx.amount, 0);
      const expenses = monthTx
        .filter((tx) => tx.type === "expense")
        .reduce((s, tx) => s + tx.amount, 0);
      const [year, m] = month.split("-");
      const label = new Date(+year, +m - 1).toLocaleString("en-IN", {
        month: "short",
      });
      return { name: label, income, expenses };
    });

    const totalIncome = data.reduce((s, d) => s + d.income, 0);
    return { data, totalIncome };
  }, [allTransactions]);

  return (
    <Card data-cy="spending-trend-chart">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <div>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Income vs Expenses
          </CardTitle>
          <CardDescription className="mt-1 flex items-center gap-2">
            <span className="text-2xl font-bold text-foreground">
              {fmt(totalIncome)}
            </span>
            <Badge
              variant="secondary"
              className="bg-success/15 text-success gap-1"
            >
              <TrendingUp className="size-3" />
              6-month
            </Badge>
          </CardDescription>
        </div>
        <div className="flex size-9 items-center justify-center rounded-lg bg-chart-1/10">
          <BarChart3 className="size-5 text-chart-1" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0}
                  />
                </linearGradient>
                <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--chart-5)"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--chart-5)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(value: number) => fmt(value)}
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  color: "var(--popover-foreground)",
                }}
                labelStyle={{ color: "var(--popover-foreground)" }}
              />
              <Area
                type="monotone"
                dataKey="income"
                stroke="var(--chart-2)"
                fill="url(#colorIncome)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="expenses"
                stroke="var(--chart-5)"
                fill="url(#colorExpenses)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 flex items-center justify-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <div className="size-3 rounded-full bg-chart-2" />
            <span className="text-muted-foreground">Income</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="size-3 rounded-full bg-chart-5" />
            <span className="text-muted-foreground">Expenses</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
