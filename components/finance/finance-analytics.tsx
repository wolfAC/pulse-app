"use client";
import { CategoryPieChart } from "@/components/finance/charts/category-pie-chart";
import { OverviewChart } from "@/components/finance/charts/overview-chart";
import { SpendingTrendChart } from "@/components/finance/charts/spending-trend-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/index";
import { PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import { useSelector } from "react-redux";

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

const fmtCompact = (n: number) => {
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000) return `₹${(n / 1_000).toFixed(0)}K`;
  return `₹${Math.round(n)}`;
};

// ─── Local-time month helper ──────────────────────────────────────────────────
const getLocalMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// ─── Month/Year Filter ────────────────────────────────────────────────────────
interface MonthFilterProps {
  selectedYear: number;
  selectedMonth: number;
  availableYears: number[];
  onChange: (year: number, month: number) => void;
}

function MonthFilter({
  selectedYear,
  selectedMonth,
  availableYears,
  onChange,
}: MonthFilterProps) {
  const now = new Date();

  return (
    <div className="flex items-center gap-2">
      <Select
        value={String(selectedYear)}
        onValueChange={(val) => {
          const yr = Number(val);
          const newMonth =
            yr === now.getFullYear() && selectedMonth > now.getMonth()
              ? now.getMonth()
              : selectedMonth;
          onChange(yr, newMonth);
        }}
      >
        <SelectTrigger className="w-24 h-9 text-sm">
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((yr) => (
            <SelectItem key={yr} value={String(yr)}>
              {yr}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={String(selectedMonth)}
        onValueChange={(val) => onChange(selectedYear, Number(val))}
      >
        <SelectTrigger className="w-36 h-9 text-sm">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          {MONTH_NAMES.map((name, i) => {
            const isFuture =
              selectedYear === now.getFullYear() && i > now.getMonth();
            return (
              <SelectItem key={i} value={String(i)} disabled={isFuture}>
                {name}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}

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
      color: "text-destructive",
      subColor: expenseChange <= 0 ? "text-green-600" : "text-destructive",
    },
    {
      icon: TrendingUp,
      label: "Income",
      value: fmtCompact(thisMonthIncome),
      sub: `${incomeChange > 0 ? "+" : ""}${incomeChange.toFixed(1)}% vs prev`,
      color: "text-green-600",
      subColor: incomeChange >= 0 ? "text-green-600" : "text-destructive",
    },
    {
      icon: PiggyBank,
      label: "Saved",
      value: fmtCompact(Math.abs(saved)),
      sub: `${Math.round(savingsRate)}% rate`,
      color: saved >= 0 ? "text-green-600" : "text-destructive",
      subColor: "text-muted-foreground",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border">
          {cells.map(({ icon: Icon, label, value, sub, color, subColor }) => (
            <div
              key={label}
              className="flex flex-col items-center justify-center gap-0.5 p-3 text-center"
            >
              <Icon className="h-3.5 w-3.5 text-muted-foreground mb-0.5" />
              <p className="text-[11px] text-muted-foreground leading-none">
                {label}
              </p>
              <p className={cn("text-base font-bold leading-tight", color)}>
                {value}
              </p>
              <p className={cn("text-[10px] leading-none mt-0.5", subColor)}>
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
export default function BudgetAnalytics() {
  const currentEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );
  const allTransactions = useSelector(
    (state: RootState) => state.finance.transactions ?? [],
  );
  const isMobile = useIsMobile();

  const transactions = useMemo(
    () => allTransactions.filter((tx) => tx.userEmail === currentEmail),
    [allTransactions, currentEmail],
  );

  // ── Available years derived from transactions ─────────────────────────────
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    years.add(new Date().getFullYear());
    transactions.forEach((tx) =>
      years.add(new Date(tx.createdAt).getFullYear()),
    );
    return [...years].sort((a, b) => b - a);
  }, [transactions]);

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
      (t) => getLocalMonth(new Date(t.createdAt)) === selectedMonthKey,
    );
    const lastMonthTx = transactions.filter(
      (t) => getLocalMonth(new Date(t.createdAt)) === prevMonthKey,
    );

    const sum = (txs: typeof transactions, type: "income" | "expense") =>
      txs.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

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
          getLocalMonth(new Date(t.createdAt)) === selectedMonthKey,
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
        (t) => getLocalMonth(new Date(t.createdAt)) === selectedMonthKey,
      ),
    [transactions, selectedMonthKey],
  );

  const topCategories = categoryData.slice(0, 5);
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
  const now = new Date();
  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── Filter Bar ─────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">{filterLabel}</CardTitle>
            {!isCurrentMonth && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Viewing historical data
              </p>
            )}
          </div>
          <MonthFilter
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            availableYears={availableYears}
            onChange={handleFilterChange}
          />
        </CardHeader>
      </Card>

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      {isMobile ? (
        <SummaryStrip {...stats} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Spending — {filterLabel}</CardDescription>
              <CardTitle className="text-2xl">
                {fmt(stats.thisMonthExpenses)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p
                className={`text-sm ${stats.expenseChange <= 0 ? "text-green-600" : "text-destructive"}`}
              >
                {stats.expenseChange > 0 ? "+" : ""}
                {stats.expenseChange.toFixed(1)}% vs prev month
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Income — {filterLabel}</CardDescription>
              <CardTitle className="text-2xl">
                {fmt(stats.thisMonthIncome)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p
                className={`text-sm ${stats.incomeChange >= 0 ? "text-green-600" : "text-destructive"}`}
              >
                {stats.incomeChange > 0 ? "+" : ""}
                {stats.incomeChange.toFixed(1)}% vs prev month
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Avg Transaction</CardDescription>
              <CardTitle className="text-2xl">
                {fmt(stats.avgTransaction)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {stats.transactionCount} transactions
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Savings Rate</CardDescription>
              <CardTitle className="text-2xl">
                {Math.round(stats.savingsRate)}%
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {fmt(stats.saved)} saved
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Charts Row 1 ───────────────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Income vs Expenses</CardTitle>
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
            <CardTitle>Spending by Category</CardTitle>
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
            <CardTitle>Spending Trend</CardTitle>
            <CardDescription>Daily pattern for {filterLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <SpendingTrendChart transactions={selectedMonthTransactions} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top Spending Categories</CardTitle>
            <CardDescription>Biggest areas in {filterLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {topCategories.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  No expense data for {filterLabel}
                </p>
              ) : (
                topCategories.map((cat, index) => (
                  <div key={cat.category} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium shrink-0">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {cat.category}
                      </p>
                    </div>
                    <div className="text-right font-semibold text-foreground shrink-0">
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
