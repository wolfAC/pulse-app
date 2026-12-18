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
              const { icon: CategoryIcon, color: categoryColor } = getCategoryIcon(b.category);
              return (
                <Card key={b.id} data-cy="budget-item">
                  <CardContent className="flex flex-col pt-4">
                    {/* Category + % used */}
                    <div className="flex items-center gap-2">
                      <CategoryIcon aria-hidden="true" className={cn("size-4 shrink-0", categoryColor)} />
                      <h3 className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold tracking-tight">
                        {b.category}
                      </h3>
                      <span className={cn("shrink-0 text-[0.9375rem] font-semibold tabular-nums", over && "text-destructive")}>
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
                      {fmt(b.spent)} of {fmt(b.limit)}
                    </p>

                    <Progress
                      value={Math.min(pct, 100)}
                      className={cn(
                        "mt-4 h-1.5",
                        over
                          ? "[&>div]:bg-destructive"
                          : pct >= 80
                            ? "[&>div]:bg-warning"
                            : "[&>div]:bg-primary",
                      )}
                    />

                    {/* Meta: left/over · month, then actions */}
                    <div className="mt-3.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
                      <span className={cn("font-medium tabular-nums", over && "text-destructive")}>
                        {fmt(Math.abs(remaining))} {over ? "over" : "left"}
                      </span>
                      <span aria-hidden="true" className="size-0.5 rounded-full bg-muted-foreground/60" />
                      <span>{formatBudgetMonth(b.month)}</span>
                      <div className="ml-auto flex shrink-0 gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          data-cy="budget-edit-button"
                          className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/6!"
                          onClick={() => {
                            navigate(`/finance/budget/edit/${b.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="size-3.5" />
                          )}
                          <span className="sr-only">Edit budget</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              data-cy="budget-delete-button"
                              className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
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
