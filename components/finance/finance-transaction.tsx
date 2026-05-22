"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  Utensils,
  Home,
  Car,
  Gamepad2,
  ShoppingBag,
  Stethoscope,
  Zap,
  Tag,
} from "lucide-react";
import { useMemo, useState } from "react";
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

function getCategoryIcon(category: string) {
  const cat = category.toLowerCase();
  if (
    cat.includes("food") ||
    cat.includes("dining") ||
    cat.includes("groceries")
  ) {
    return {
      icon: Utensils,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    };
  }
  if (cat.includes("rent") || cat.includes("housing") || cat.includes("home")) {
    return { icon: Home, color: "text-blue-500", bgColor: "bg-blue-500/10" };
  }
  if (
    cat.includes("transport") ||
    cat.includes("gas") ||
    cat.includes("car") ||
    cat.includes("travel")
  ) {
    return { icon: Car, color: "text-purple-500", bgColor: "bg-purple-500/10" };
  }
  if (
    cat.includes("entertainment") ||
    cat.includes("game") ||
    cat.includes("movie")
  ) {
    return {
      icon: Gamepad2,
      color: "text-pink-500",
      bgColor: "bg-pink-500/10",
    };
  }
  if (
    cat.includes("shopping") ||
    cat.includes("clothes") ||
    cat.includes("amazon")
  ) {
    return {
      icon: ShoppingBag,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    };
  }
  if (
    cat.includes("health") ||
    cat.includes("medicine") ||
    cat.includes("doctor")
  ) {
    return {
      icon: Stethoscope,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    };
  }
  if (
    cat.includes("utility") ||
    cat.includes("electricity") ||
    cat.includes("water")
  ) {
    return { icon: Zap, color: "text-yellow-500", bgColor: "bg-yellow-500/10" };
  }
  return { icon: Tag, color: "text-slate-500", bgColor: "bg-slate-500/10" };
}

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

// ─── Props ────────────────────────────────────────────────────────────────────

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
      bgColor: "bg-green-500/10",
      iconColor: "text-green-500",
    },
    {
      icon: TrendingDown,
      label: "Expenses",
      value: fmtCompact(expenses),
      color: "text-destructive",
      bgColor: "bg-orange-500/10",
      iconColor: "text-orange-500",
    },
    {
      icon: Wallet,
      label: "Net",
      value: (net >= 0 ? "+" : "−") + fmtCompact(Math.abs(net)),
      color: net >= 0 ? "text-green-600" : "text-destructive",
      bgColor: net >= 0 ? "bg-emerald-500/10" : "bg-destructive/10",
      iconColor: net >= 0 ? "text-emerald-500" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border">
          {cells.map(
            ({ icon: Icon, label, value, color, bgColor, iconColor }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center gap-1 p-3 text-center"
              >
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-lg",
                    bgColor,
                  )}
                >
                  <Icon className={cn("size-3.5", iconColor)} />
                </div>
                <p className="text-[11px] text-muted-foreground leading-none">
                  {label}
                </p>
                <p className={cn("text-base font-bold leading-tight", color)}>
                  {value}
                </p>
              </div>
            ),
          )}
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

  // ── Month filter state ─────────────────────────────────────────────────────
  const [selectedYear, setSelectedYear] = useState(() =>
    new Date().getFullYear(),
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().getMonth(),
  );

  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
  const filterLabel = `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;
  const now = new Date();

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
      {/* ── Section Heading ───────────────────────────────────────────────── */}
      <div className="space-y-1"></div>

      {/* ── Summary ───────────────────────────────────────────────────────── */}
      {isMobile ? (
        <SummaryStrip {...totals} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-green-500/10">
                  <TrendingUp className="size-5 text-green-500" />
                </div>
                <p className="text-sm text-muted-foreground">Total Income</p>
              </div>
              <p className="text-2xl font-bold text-green-600">
                +{fmt(totals.income)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500/10">
                  <TrendingDown className="size-5 text-orange-500" />
                </div>
                <p className="text-sm text-muted-foreground">Total Expenses</p>
              </div>
              <p className="text-2xl font-bold text-destructive">
                -{fmt(totals.expenses)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    totals.net >= 0 ? "bg-emerald-500/10" : "bg-destructive/10",
                  )}
                >
                  <Wallet
                    className={cn(
                      "size-5",
                      totals.net >= 0 ? "text-emerald-500" : "text-destructive",
                    )}
                  />
                </div>
                <p className="text-sm text-muted-foreground">Net Balance</p>
              </div>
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
        <CardContent className="space-y-4">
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
          <div className="pt-4 border-t">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
              <Select
                value={String(selectedYear)}
                onValueChange={(val) => setSelectedYear(Number(val))}
              >
                <SelectTrigger className="w-24 h-8 text-xs">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 5 }, (_, i) => {
                    const year = new Date().getFullYear() - i;
                    return <SelectItem key={year} value={String(year)}>{year}</SelectItem>;
                  })}
                </SelectContent>
              </Select>
              <Select
                value={String(selectedMonth)}
                onValueChange={(val) => setSelectedMonth(Number(val))}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((month, i) => (
                    <SelectItem key={month} value={String(i)}>{month}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Badge variant="secondary" className="text-xs shrink-0">
                {filtered.length} transaction{filtered.length !== 1 ? "s" : ""}
              </Badge>
            </div>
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
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      tx.type === "income"
                        ? "bg-green-100 text-green-600"
                        : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {tx.type === "income" ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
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
