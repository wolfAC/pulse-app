"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Ring } from "@/components/ui/ring";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBudgets } from "@/features/finance/hooks/queries";
import { useTransactions } from "@/features/finance/hooks/queries";
import { Budget, Transaction } from "@/db/types";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useDeleteBudget } from "@/features/finance/hooks/mutations";
import {
  AlertTriangle,
  Check,
  CreditCard,
  Pencil,
  PiggyBank,
  Trash2,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { getCategoryIcon, fmt, fmtCompact } from "@/features/finance/utils";
import { BudgetsOverviewProps } from "../types";

// "2026-10" → "Oct 2026"
function formatBudgetMonth(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short", year: "numeric" });
}

// Days still to spend in a budget's month, today included. 0 once the month is over, the whole month while it is ahead.
function daysLeftInBudgetMonth(monthKey: string, now = new Date()): number {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return 0;
  const daysInMonth = new Date(y, m, 0).getDate();
  const nowIndex = now.getFullYear() * 12 + now.getMonth();
  const monthIndex = y * 12 + (m - 1);
  if (monthIndex < nowIndex) return 0;
  if (monthIndex > nowIndex) return daysInMonth;
  return daysInMonth - now.getDate() + 1;
}

// ─── Summary strip ────────────────────────────────────────────────────────────

function SummaryStrip({
  totalBudget,
  totalSpent,
}: {
  totalBudget: number;
  totalSpent: number;
  overBudgetCount: number;
}) {
  const remaining = totalBudget - totalSpent;

  const cells = [
    {
      icon: Wallet,
      label: "Budget",
      value: fmtCompact(totalBudget),
      iconColor: "text-chart-1",
    },
    {
      icon: CreditCard,
      label: "Spent",
      value: fmtCompact(totalSpent),
      iconColor: "text-warning",
    },
    {
      icon: PiggyBank,
      label: remaining >= 0 ? "Left" : "Over",
      value: fmtCompact(Math.abs(remaining)),
      iconColor: remaining >= 0 ? "text-success" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden" data-cy="summary-strip">
      <CardContent className="p-0">
        <div className="grid grid-cols-3">
          {cells.map(({ icon: Icon, label, value, iconColor }, index) => (
            <div
              key={label}
              className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
            >
              {index > 0 && (
                <span
                  aria-hidden
                  className="absolute inset-y-[22%] left-0 w-px bg-border"
                />
              )}
              <div className="flex items-baseline justify-center gap-1.5">
                <Icon aria-hidden="true" className={cn("size-3.5", iconColor)} />
                <span className="text-lg font-semibold tabular-nums tracking-tight leading-none">
                  {value}
                </span>
              </div>
              <p className="text-[11px] font-medium text-muted-foreground">
                {label}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function BudgetsOverview({
  viewMode,
  currentEmail,
  onAddBudget,
}: BudgetsOverviewProps) {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const isLoading = isNavigating;
  const deleteBudget = useDeleteBudget();
  const { budgets } = useBudgets({ userEmail: currentEmail });
  // With no budgets at all there is nothing to filter or summarise.
  const hasData = budgets.length > 0;
  const { transactions } = useTransactions({
    userEmail: currentEmail,
    all: true,
  });

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [statusFilter, setStatusFilter] = useState<"all" | "over" | "on-track">("all");

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    transactions
      .filter((tx: Transaction) => {
        const d = new Date(tx.transactionDate);
        const txMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        return tx.type === "expense" && txMonth === selectedMonthKey;
      })
      .forEach((tx: Transaction) => {
        map[tx.category] = (map[tx.category] ?? 0) + tx.amount;
      });
    return map;
  }, [transactions, selectedMonthKey]);

  const enriched = useMemo(
    () =>
      budgets
        .filter((b: Budget) => b.month === selectedMonthKey)
        .map((b: Budget) => ({
          ...b,
          spent: spentByCategory[b.category] ?? 0,
        })),
    [budgets, spentByCategory, selectedMonthKey],
  );

  const filteredEnriched = useMemo(() => {
    if (statusFilter === "over") return enriched.filter((b) => b.spent > b.limit);
    if (statusFilter === "on-track") return enriched.filter((b) => b.spent <= b.limit);
    return enriched;
  }, [enriched, statusFilter]);

  const stats = useMemo(() => {
    const totalBudget = filteredEnriched.reduce(
      (s: number, b: Budget & { spent: number }) => s + b.limit,
      0,
    );
    const totalSpent = filteredEnriched.reduce(
      (s: number, b: Budget & { spent: number }) => s + b.spent,
      0,
    );
    const overBudgetCount = filteredEnriched.filter(
      (b: Budget & { spent: number }) => b.spent > b.limit,
    ).length;
    return { totalBudget, totalSpent, overBudgetCount };
  }, [filteredEnriched]);

  const overAlert = stats.overBudgetCount > 0 && (
    <Alert variant="destructive">
      <AlertTriangle aria-hidden="true" className="size-4" />
      <AlertDescription>
        {stats.overBudgetCount} budget
        {stats.overBudgetCount > 1 ? "s have" : " has"} exceeded the limit this
        month.
      </AlertDescription>
    </Alert>
  );

  const filterBar = (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
      <DateFilter value={selectedMonthKey} onChange={setSelectedMonthKey} variant="month" dataCy="budgets-month-filter" fitContent />
      <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
        <SelectTrigger aria-label="Filter by budget status" data-active={statusFilter !== "all"} className="h-8 data-[size=default]:h-9 w-36 min-w-0 flex-1 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="over">Over Limit</SelectItem>
          <SelectItem value="on-track">On Track</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );

  // ── LIST MODE ──────────────────────────────────────────────────────────────
  if (viewMode === "list") {
    return (
      <div className="space-y-4 pb-4">
        {hasData && overAlert}

        {hasData && <SummaryStrip {...stats} />}

        {hasData && filterBar}

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[0.9375rem] font-semibold tracking-tight">Budgets — {selectedMonthKey}</CardTitle>
              <Button
                variant="link"
                disabled={isLoading}
                onClick={() => {
                  startNavigation(onAddBudget);
                }}
              >
                {isLoading ? "Opening..." : "Add budget"}
              </Button>
            </div>
            <CardDescription>
              {fmt(stats.totalSpent)} spent of {fmt(stats.totalBudget)} budgeted
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {filteredEnriched.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No budgets found"
                description="Set a monthly spending limit for a category to stay on track."
                action={{
                  label: "Add Budget",
                  onClick: () => {
                    startNavigation(onAddBudget);
                  },
                }}
              />
            ) : (
              filteredEnriched.map((b: Budget & { spent: number }) => {
                const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
                const over = pct > 100;
                return (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-2 hover:bg-foreground/4 transition-colors"
                  >
                    {/* Category + mobile actions */}
                    <div className="flex w-full items-center gap-2 sm:w-28 sm:shrink-0">
                      <span className="flex-1 truncate text-sm font-medium">
                        {b.category}
                      </span>
                      <div className="flex gap-1.5 sm:hidden shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-9 text-muted-foreground hover:text-primary hover:bg-transparent!"
                          onClick={() => {
                            navigate(`/finance/budget/edit/${b.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="size-4" />
                          )}
                          <span className="sr-only">Edit budget</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-9 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Trash2 className="size-4" />
                              <span className="sr-only">Delete budget</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete budget?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This budget will be permanently deleted.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="flex-row justify-end">
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    await deleteBudget.mutateAsync(String(b.id));
                                    toast({
                                      title: "Budget deleted",
                                      description: "The budget has been removed.",
                                    });
                                  } catch (error) {
                                    toast({
                                      variant: "destructive",
                                      title: "Failed to delete budget",
                                      description:
                                        error instanceof Error
                                          ? error.message
                                          : "Something went wrong while deleting the budget.",
                                    });
                                  }
                                }}
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>

                    {/* Progress */}
                    <Progress
                      value={Math.min(pct, 100)}
                      className={cn(
                        "h-2 w-full sm:flex-1",
                        over && "[&>div]:bg-destructive",
                      )}
                    />

                    {/* Amounts */}
                    <div
                      className={cn(
                        "w-full text-sm tabular-nums sm:w-32 sm:shrink-0 sm:text-right",
                        over ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {fmt(b.spent)} / {fmt(b.limit)}
                    </div>

                    {/* Desktop actions */}
                    <div className="hidden sm:flex gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-primary hover:bg-transparent!"
                        data-cy="budget-edit-button"
                        onClick={() =>
                          navigate(`/finance/budget/edit/${b.id}`)
                        }
                      >
                        <Pencil className="size-3.5" />
                        <span className="sr-only">Edit budget</span>
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                            data-cy="budget-delete-button"
                          >
                            <Trash2 className="size-3.5" />
                            <span className="sr-only">Delete budget</span>
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete budget?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This budget will be permanently deleted.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="flex-row justify-end">
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              data-cy="budget-confirm-delete"
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={async () => {
                                try {
                                  await deleteBudget.mutateAsync(String(b.id));
                                  toast({
                                    title: "Budget deleted",
                                    description: "The budget has been removed.",
                                  });
                                } catch (error) {
                                  toast({
                                    variant: "destructive",
                                    title: "Failed to delete budget",
                                    description:
                                      error instanceof Error
                                        ? error.message
                                        : "Something went wrong while deleting the budget.",
                                  });
                                }
                              }}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── GRID MODE ──────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full flex-col">
      {hasData && <div className="shrink-0 space-y-4">{filterBar}</div>}

      <div
        className={cn(
          "flex-1 overflow-y-auto no-scrollbar",
          hasData && "mt-4",
          filteredEnriched.length > 0 && "pb-4",
        )}
      >
        {hasData && (
          <div className="space-y-4 pb-4">
            {overAlert}
            <SummaryStrip {...stats} />
          </div>
        )}
        {filteredEnriched.length === 0 ? (
          <EmptyState
            icon={Wallet}
            centered
            title="No budgets found"
            description="Set a monthly spending limit for a category to stay on track."
            action={{
              label: "Add Budget",
              onClick: () => {
                startNavigation(onAddBudget);
              },
            }}
          />
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEnriched.map((b: Budget & { spent: number }) => {
              const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
              const over = pct > 100;
              const remaining = b.limit - b.spent;
              const { icon: CategoryIcon } = getCategoryIcon(b.category);
              const daysLeft = daysLeftInBudgetMonth(b.month);
              return (
                <Card key={b.id} data-cy="budget-item" className="card-tint rounded-3xl">
                  <CardContent className="flex flex-col gap-4 pt-4">
                    {/* Title + status pill */}
                    <div className="flex items-center gap-2">
                      <CategoryIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <h3 className="min-w-0 flex-1 text-base font-medium">
                        <button
                          type="button"
                          data-cy="budget-edit-button"
                          aria-label={`Edit ${b.category} budget`}
                          className="max-w-full cursor-pointer truncate rounded-md text-left outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                          onClick={() => navigate(`/finance/budget/edit/${b.id}`)}
                          disabled={isLoading}
                        >
                          {b.category}
                        </button>
                      </h3>
                      {over ? (
                        <Badge variant="danger" data-cy="budget-status">
                          <AlertTriangle aria-hidden="true" />
                          Over by {fmt(Math.abs(remaining))}
                        </Badge>
                      ) : pct >= 80 ? (
                        <Badge variant="warning" data-cy="budget-status">
                          <AlertTriangle aria-hidden="true" />
                          Near limit
                        </Badge>
                      ) : (
                        <Badge variant="success" data-cy="budget-status">
                          <Check aria-hidden="true" />
                          On track
                        </Badge>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            data-cy="budget-delete-button"
                            aria-label="Delete budget"
                            className="shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete budget?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This budget will be permanently deleted.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="flex-row justify-end">
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              data-cy="budget-confirm-delete"
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              onClick={async () => {
                                try {
                                  await deleteBudget.mutateAsync(String(b.id));
                                  toast({
                                    title: "Budget deleted",
                                    description: "The budget has been removed.",
                                  });
                                } catch (error) {
                                  toast({
                                    variant: "destructive",
                                    title: "Failed to delete budget",
                                    description:
                                      error instanceof Error
                                        ? error.message
                                        : "Something went wrong while deleting the budget.",
                                  });
                                }
                              }}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    {/* Ring + daily allowance */}
                    <div className="flex items-center gap-4">
                      <Ring
                        value={Math.min(pct, 100)}
                        label={`${b.category} budget, ${pct.toFixed(0)} percent spent`}
                      >
                        <b className="text-xl font-medium tabular-nums">{pct.toFixed(0)}%</b>
                        <span className="text-xs text-muted-foreground">spent</span>
                      </Ring>
                      <div className="min-w-0 flex-1" data-cy="budget-daily">
                        {over ? (
                          <>
                            <p className="text-xl font-medium tabular-nums text-destructive">{fmt(Math.abs(remaining))}</p>
                            <p className="text-sm text-muted-foreground">over this budget</p>
                          </>
                        ) : daysLeft > 0 ? (
                          <>
                            <p className="text-sm text-muted-foreground">You can spend</p>
                            <p className="text-xl font-medium tabular-nums">{fmt(remaining / daysLeft)} a day</p>
                            <p className="text-sm text-muted-foreground">
                              for {daysLeft} {daysLeft === 1 ? "day" : "days"}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-xl font-medium tabular-nums">{fmt(remaining)}</p>
                            <p className="text-sm text-muted-foreground">left when {formatBudgetMonth(b.month)} ended</p>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Budget / Spent / Left */}
                    <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3">
                      <div>
                        <dt className="text-xs text-muted-foreground">Budget</dt>
                        <dd className="text-sm font-medium tabular-nums">{fmt(b.limit)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Spent</dt>
                        <dd className="text-sm font-medium tabular-nums">{fmt(b.spent)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">{over ? "Over" : "Left"}</dt>
                        <dd className={cn("text-sm font-medium tabular-nums", over && "text-destructive")}>
                          {fmt(Math.abs(remaining))}
                        </dd>
                      </div>
                    </dl>
                    <p className="text-xs text-muted-foreground">{formatBudgetMonth(b.month)}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
