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
import { Button } from "@/components/ui/button";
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
import {
  PiggyBank,
  TrendingDown,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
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
  selectedMonth: number; // 0-indexed
  availableMonths: { year: number; month: number }[];
  onChange: (year: number, month: number) => void;
  isMobile: boolean;
}

function MonthFilter({
  selectedYear,
  selectedMonth,
  availableMonths,
  onChange,
  isMobile,
}: MonthFilterProps) {
  const availableYears = useMemo(
    () =>
      [...new Set(availableMonths.map((m) => m.year))].sort((a, b) => b - a),
    [availableMonths],
  );

  const monthsForYear = useMemo(
    () =>
      availableMonths
        .filter((m) => m.year === selectedYear)
        .map((m) => m.month)
        .sort((a, b) => a - b),
    [availableMonths, selectedYear],
  );

  // Arrow navigation sorted descending (newest first)
  const sortedDesc = [...availableMonths].sort((a, b) =>
    b.year !== a.year ? b.year - a.year : b.month - a.month,
  );
  const currentIndex = sortedDesc.findIndex(
    (m) => m.year === selectedYear && m.month === selectedMonth,
  );
  const canGoPrev = currentIndex < sortedDesc.length - 1; // older
  const canGoNext = currentIndex > 0; // newer

  const goToPrev = () => {
    if (canGoPrev) {
      const { year, month } = sortedDesc[currentIndex + 1];
      onChange(year, month);
    }
  };
  const goToNext = () => {
    if (canGoNext) {
      const { year, month } = sortedDesc[currentIndex - 1];
      onChange(year, month);
    }
  };

  const now = new Date();
  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  if (isMobile) {
    return (
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={goToPrev}
          disabled={!canGoPrev}
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <Select
          value={`${selectedYear}-${selectedMonth}`}
          onValueChange={(val) => {
            const [y, m] = val.split("-").map(Number);
            onChange(y, m);
          }}
        >
          <SelectTrigger className="h-8 flex-1 text-sm font-medium min-w-0">
            <SelectValue>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                {MONTH_NAMES[selectedMonth].slice(0, 3)} {selectedYear}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {sortedDesc.map(({ year, month }) => {
              const isCurr =
                year === now.getFullYear() && month === now.getMonth();
              return (
                <SelectItem key={`${year}-${month}`} value={`${year}-${month}`}>
                  {MONTH_NAMES[month]} {year}
                  {isCurr && (
                    <span className="ml-1.5 text-[10px] text-muted-foreground">
                      (current)
                    </span>
                  )}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={goToNext}
          disabled={!canGoNext}
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  // Desktop: year dropdown + month pills + arrows
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Year select */}
      <div className="flex items-center gap-2 shrink-0">
        <CalendarDays className="h-4 w-4 text-muted-foreground" />
        <Select
          value={String(selectedYear)}
          onValueChange={(val) => {
            const yr = Number(val);
            const latest = availableMonths
              .filter((m) => m.year === yr)
              .sort((a, b) => b.month - a.month)[0];
            if (latest) onChange(latest.year, latest.month);
          }}
        >
          <SelectTrigger className="h-8 w-21.5 text-sm font-semibold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {availableYears.map((yr) => (
              <SelectItem key={yr} value={String(yr)}>
                {yr}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="h-5 w-px bg-border hidden sm:block" />

      {/* Prev arrow */}
      <Button
        variant="outline"
        size="icon"
        className="h-7 w-7 shrink-0"
        onClick={goToPrev}
        disabled={!canGoPrev}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </Button>

      {/* Month pills for selected year */}
      <div className="flex items-center gap-1 flex-wrap">
        {monthsForYear.map((m) => {
          const isSelected = m === selectedMonth;
          return (
            <button
              key={m}
              onClick={() => onChange(selectedYear, m)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              {MONTH_NAMES[m].slice(0, 3)}
            </button>
          );
        })}
      </div>

      {/* Next arrow */}
      <Button
        variant="outline"
        size="icon"
        className="h-7 w-7 shrink-0"
        onClick={goToNext}
        disabled={!canGoNext}
        aria-label="Next month"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </Button>

      {/* "Today" jump button */}
      {!isCurrentMonth && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-xs text-muted-foreground"
          onClick={() => onChange(now.getFullYear(), now.getMonth())}
        >
          Today
        </Button>
      )}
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

  // ── All months that have any transaction data ─────────────────────────────
  const availableMonths = useMemo(() => {
    const seen = new Set<string>();
    const result: { year: number; month: number }[] = [];

    // Always include current month
    const now = new Date();
    seen.add(`${now.getFullYear()}-${now.getMonth()}`);
    result.push({ year: now.getFullYear(), month: now.getMonth() });

    transactions.forEach((tx) => {
      const d = new Date(tx.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({ year: d.getFullYear(), month: d.getMonth() });
      }
    });

    return result.sort((a, b) =>
      b.year !== a.year ? b.year - a.year : b.month - a.month,
    );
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

  // Only this month's transactions for the trend chart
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
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg truncate">
              {filterLabel}
            </h2>
            {!isCurrentMonth && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Viewing historical data
              </p>
            )}
          </div>

          {/* Mobile filter inline with heading */}
          {isMobile && (
            <div className="flex-1 max-w-55">
              <MonthFilter
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                availableMonths={availableMonths}
                onChange={handleFilterChange}
                isMobile={true}
              />
            </div>
          )}
        </div>

        {/* Desktop filter bar */}
        {!isMobile && (
          <MonthFilter
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            availableMonths={availableMonths}
            onChange={handleFilterChange}
            isMobile={false}
          />
        )}
      </div>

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
            {/* OverviewChart shows 6-month window around the selected month */}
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
