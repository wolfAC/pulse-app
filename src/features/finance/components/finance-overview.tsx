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
import { useBudgets } from "@/features/finance/hooks/useBudgets";
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import { Budget, Transaction } from "@/db/types";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { budgetsRepo } from "@/repositories/budgetsRepo";
import { RootState } from "@/store/index";
import { setLoading as setAppLoading } from "@/store/slices/app";
import {
  AlertTriangle,
  CreditCard,
  Pencil,
  PiggyBank,
  Trash2,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getCategoryIcon, fmt, fmtCompact } from "@/features/finance/utils";
import { BudgetsOverviewProps } from "../types";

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
      iconColor: "text-blue-500",
    },
    {
      icon: CreditCard,
      label: "Spent",
      value: fmtCompact(totalSpent),
      iconColor: "text-orange-500",
    },
    {
      icon: PiggyBank,
      label: remaining >= 0 ? "Left" : "Over",
      value: fmtCompact(Math.abs(remaining)),
      iconColor: remaining >= 0 ? "text-success" : "text-destructive",
    },
  ];

  return (
    <Card className="overflow-hidden">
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
                  className="absolute inset-y-[22%] left-0 w-px bg-gradient-to-b from-transparent via-border to-transparent"
                />
              )}
              <div className="flex items-baseline justify-center gap-1.5">
                <Icon className={cn("size-3.5", iconColor)} />
                <span className="font-mono text-lg font-bold tabular-nums leading-none">
                  {value}
                </span>
              </div>
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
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
  const dispatch = useDispatch();
  const router = useRouter();
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const { budgets } = useBudgets({ userEmail: currentEmail });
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
      <AlertTriangle className="h-4 w-4" />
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
        <SelectTrigger aria-label="Filter by budget status" className="h-8 w-36 shrink-0 text-xs">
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
        {overAlert}

        <SummaryStrip {...stats} />

        {filterBar}

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle>Budgets — {selectedMonthKey}</CardTitle>
              <Button
                variant="link"
                disabled={isLoading}
                onClick={() => {
                  dispatch(setAppLoading(true));
                  onAddBudget();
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
                    dispatch(setAppLoading(true));
                    onAddBudget();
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
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 hover:bg-muted/50 transition-colors"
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
                          className="h-9 w-9 text-muted-foreground hover:text-primary hover:bg-transparent!"
                          onClick={() => {
                            dispatch(setAppLoading(true));
                            router.push(`/finance/budget/edit/${b.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="h-4 w-4" />
                          )}
                          <span className="sr-only">Edit budget</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Trash2 className="h-4 w-4" />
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
                                    await budgetsRepo.delete(String(b.id));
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
                        "w-full text-sm sm:w-32 sm:shrink-0 sm:text-right",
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
                        className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-transparent!"
                        data-cy="budget-edit-button"
                        onClick={() =>
                          router.push(`/finance/budget/edit/${b.id}`)
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="sr-only">Edit budget</span>
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                            data-cy="budget-delete-button"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
                                  await budgetsRepo.delete(String(b.id));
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
      <div className="shrink-0 space-y-4">
        {overAlert}

        <SummaryStrip {...stats} />

        {filterBar}
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar mt-4 pb-4">
        {filteredEnriched.length === 0 ? (
          <EmptyState
            icon={Wallet}
            centered
            title="No budgets found"
            description="Set a monthly spending limit for a category to stay on track."
            action={{
              label: "Add Budget",
              onClick: () => {
                dispatch(setAppLoading(true));
                onAddBudget();
              },
            }}
          />
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEnriched.map((b: Budget & { spent: number }) => {
              const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
              const over = pct > 100;
              const remaining = b.limit - b.spent;
              return (
                <Card
                  key={b.id}
                  data-cy="budget-item"
                  className={cn(
                    "transition-colors",
                    over && "border-destructive/50",
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {(() => {
                          const {
                            icon: Icon,
                            color,
                            bgColor,
                          } = getCategoryIcon(b.category);
                          return (
                            <div
                              className={cn(
                                "flex size-9 items-center justify-center rounded-xl",
                                bgColor,
                              )}
                            >
                              <Icon className={cn("size-5", color)} />
                            </div>
                          );
                        })()}
                        <CardTitle className="text-lg">{b.category}</CardTitle>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          data-cy="budget-edit-button"
                          className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-transparent!"
                          onClick={() => {
                            dispatch(setAppLoading(true));
                            router.push(`/finance/budget/edit/${b.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="h-4 w-4" />
                          )}
                          <span className="sr-only">Edit budget</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              data-cy="budget-delete-button"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                            >
                              <Trash2 className="h-4 w-4" />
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
                                    await budgetsRepo.delete(String(b.id));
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
                    <CardDescription>{b.month}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Spent</span>
                        <span
                          className={cn(
                            "font-medium",
                            over ? "text-destructive" : "text-foreground",
                          )}
                        >
                          {fmt(b.spent)} / {fmt(b.limit)}
                        </span>
                      </div>
                      <Progress
                        value={Math.min(pct, 100)}
                        className={cn("h-3", over && "[&>div]:bg-destructive")}
                      />
                      <div className="flex items-center justify-between text-sm">
                        <span
                          className={cn(
                            "font-medium",
                            over ? "text-destructive" : "text-success",
                          )}
                        >
                          {over ? "−" : "+"}
                          {fmt(Math.abs(remaining))}
                        </span>
                        <span
                          className={cn(
                            "text-xs px-2 py-0.5 rounded-full font-medium",
                            over
                              ? "bg-destructive/10 text-destructive"
                              : pct >= 80
                                ? "bg-warning/20 text-warning-foreground"
                                : "bg-success/20 text-success",
                          )}
                        >
                          {pct.toFixed(0)}% used
                        </span>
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
