"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RootState } from "@/store/index";
import { deleteTransaction } from "@/store/slices/finance";
import { setLoading as setAppLoading } from "@/store/slices/app";
import { cn } from "@/lib/utils";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Pencil,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { TransactionType } from "@/lib/types/finance";
import { useIsMobile } from "@/hooks/use-mobile";
import { useRouter } from "next/navigation";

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
  return `₹${n}`;
};

const fmtDate = (d: number) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

// ─── Month Filter ─────────────────────────────────────────────────────────────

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

  const sortedDesc = [...availableMonths].sort((a, b) =>
    b.year !== a.year ? b.year - a.year : b.month - a.month,
  );
  const currentIndex = sortedDesc.findIndex(
    (m) => m.year === selectedYear && m.month === selectedMonth,
  );
  const canGoPrev = currentIndex < sortedDesc.length - 1;
  const canGoNext = currentIndex > 0;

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
    <div className="flex items-center gap-2 flex-wrap">
      <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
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
        <SelectTrigger className="h-8 w-24 text-sm font-semibold">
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

      <div className="h-5 w-px bg-border" />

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
  income,
  expenses,
  net,
}: {
  income: number;
  expenses: number;
  net: number;
}) {
  const cells = [
    {
      icon: TrendingUp,
      label: "Income",
      value: fmtCompact(income),
      color: "text-green-600",
    },
    {
      icon: TrendingDown,
      label: "Expenses",
      value: fmtCompact(expenses),
      color: "text-destructive",
    },
    {
      icon: Wallet,
      label: "Net",
      value: (net >= 0 ? "+" : "−") + fmtCompact(Math.abs(net)),
      color: net >= 0 ? "text-green-600" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border">
          {cells.map(({ icon: Icon, label, value, color }) => (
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
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface TransactionsSectionProps {
  viewMode: string;
  userEmail: string | null;
  onImportTransaction: () => void;
}

// ─── Main component ───────────────────────────────────────────────────────────

export function TransactionsSection({
  viewMode,
  userEmail,
  onImportTransaction,
}: TransactionsSectionProps) {
  const dispatch = useDispatch();
  const router = useRouter();
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const allTransactions = useSelector(
    (state: RootState) => state.finance.transactions,
  );
  const isMobile = useIsMobile();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const userTx = useMemo(
    () => allTransactions.filter((tx) => tx.userEmail === userEmail),
    [allTransactions, userEmail],
  );

  // ── Available months from transactions ─────────────────────────────────────
  const availableMonths = useMemo(() => {
    const seen = new Set<string>();
    const result: { year: number; month: number }[] = [];

    // Always include current month
    const now = new Date();
    seen.add(`${now.getFullYear()}-${now.getMonth()}`);
    result.push({ year: now.getFullYear(), month: now.getMonth() });

    userTx.forEach((tx) => {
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
  }, [userTx]);

  // ── Month filter state ─────────────────────────────────────────────────────
  const [selectedYear, setSelectedYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().getMonth(),
  );

  const handleMonthChange = useCallback((year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
  }, []);

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
  const now = new Date();
  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  // ── Filtering ──────────────────────────────────────────────────────────────
  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    userTx.forEach((tx) => cats.add(tx.category));
    return Array.from(cats).sort();
  }, [userTx]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return userTx.filter((tx) => {
      const matchMonth =
        getLocalMonth(new Date(tx.createdAt)) === selectedMonthKey;
      const matchSearch =
        (tx.note ?? "").toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.counterParty ?? "").toLowerCase().includes(q);
      const matchType = typeFilter === "all" || tx.type === typeFilter;
      const matchCat =
        categoryFilter === "all" || tx.category === categoryFilter;
      return matchMonth && matchSearch && matchType && matchCat;
    });
  }, [userTx, search, typeFilter, categoryFilter, selectedMonthKey]);

  const totals = useMemo(() => {
    const income = filtered
      .filter((tx) => tx.type === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    const expenses = filtered
      .filter((tx) => tx.type === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    return { income, expenses, net: income - expenses };
  }, [filtered]);

  return (
    <div className="space-y-4">
      {/* ── Month Filter Bar ──────────────────────────────────────────────── */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg truncate">
              {filterLabel}
            </h2>
          </div>

          {/* Mobile: inline with heading */}
          {isMobile && (
            <div className="flex-1 max-w-55">
              <MonthFilter
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                availableMonths={availableMonths}
                onChange={handleMonthChange}
                isMobile={true}
              />
            </div>
          )}
        </div>

        {/* Desktop filter row */}
        {!isMobile && (
          <MonthFilter
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            availableMonths={availableMonths}
            onChange={handleMonthChange}
            isMobile={false}
          />
        )}
      </div>

      {/* ── Summary ───────────────────────────────────────────────────────── */}
      {isMobile ? (
        <SummaryStrip {...totals} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Total Income</p>
              <p className="text-2xl font-bold text-green-600">
                +{fmt(totals.income)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Total Expenses</p>
              <p className="text-2xl font-bold text-destructive">
                -{fmt(totals.expenses)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Net Balance</p>
              <p
                className={cn(
                  "text-2xl font-bold",
                  totals.net >= 0 ? "text-green-600" : "text-destructive",
                )}
              >
                {totals.net >= 0 ? "+" : ""}
                {fmt(totals.net)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Search / Type / Category Filters ─────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Filter Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                data-cy="finance-transaction-search"
                placeholder="Search note, category, merchant…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              data-cy="finance-type-filter"
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as "all" | TransactionType)}
            >
              <SelectTrigger className="w-full sm:w-37.5">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>
            <Select
              data-cy="finance-category-filter"
              value={categoryFilter}
              onValueChange={setCategoryFilter}
            >
              <SelectTrigger className="w-full sm:w-45">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {allCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* ── Transaction List ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Transaction History</CardTitle>
              <CardDescription>
                {filtered.length} transaction
                {filtered.length !== 1 ? "s" : ""} in {filterLabel}
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={onImportTransaction}>
              <Download className="mr-1 h-3.5 w-3.5" />
              Import
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No transactions found for {filterLabel}. Adjust filters or add a
              new transaction.
            </p>
          ) : (
            <div
              className={cn(
                "space-y-2",
                viewMode === "grid" &&
                  "sm:grid sm:grid-cols-2 sm:gap-2 sm:space-y-0",
              )}
            >
              {filtered.map((tx) => (
                <div
                  key={tx.id}
                  data-cy="transaction-item"
                  className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/50"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                      tx.type === "income"
                        ? "bg-green-100 text-green-600"
                        : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {tx.type === "income" ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {tx.counterParty || tx.note || tx.category}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tx.category} · {fmtDate(tx.createdAt)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-sm font-semibold",
                      tx.type === "income"
                        ? "text-green-600"
                        : "text-foreground",
                    )}
                  >
                    {tx.type === "income" ? "+" : "−"}
                    {fmt(tx.amount)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary"
                    data-cy="transaction-edit-button"
                    onClick={() => {
                      dispatch(setAppLoading(true));
                      router.push(`/finance/transaction/edit/${tx.id}`);
                    }}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <Pencil className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    data-cy="transaction-delete-button"
                    onClick={() => dispatch(deleteTransaction(tx.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
