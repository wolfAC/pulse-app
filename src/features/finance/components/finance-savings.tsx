"use client";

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
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { ICON_MAP } from "@/features/finance/constants";
import { fmt, fmtCompact, fmtDate } from "@/features/finance/utils";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { cn, capitalizeFirst } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useDeleteSavingsGoal, useUpdateSavingsGoal } from "@/features/goals/hooks/mutations";
import { Pencil, PiggyBank, Plus, Target, Trash2, Trophy } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { SavingsSectionProps } from "../types";

// ─── Summary strip (mobile) ───────────────────────────────────────────────────

function SummaryStrip({
  totalSaved,
  totalTarget,
  completed,
  total,
}: {
  totalSaved: number;
  totalTarget: number;
  completed: number;
  total: number;
}) {
  const cells = [
    {
      icon: PiggyBank,
      label: "Saved",
      value: fmtCompact(totalSaved),
      iconColor: "text-success",
    },
    {
      icon: Target,
      label: "Target",
      value: fmtCompact(totalTarget),
      iconColor: "text-chart-1",
    },
    {
      icon: Trophy,
      label: "Done",
      value: `${completed}/${total}`,
      iconColor: "text-primary",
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

export function SavingsSection({
  viewMode,
  currentEmail,
  onAddSavingsGoal,
}: SavingsSectionProps) {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const isLoading = isNavigating;
  const updateSavingsGoal = useUpdateSavingsGoal();
  const deleteSavingsGoal = useDeleteSavingsGoal();
  const currentCurrency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const { goals } = useSavingsGoals({
    userEmail: currentEmail,
  });
  const [contributionGoalId, setContributionGoalId] = useState<string | null>(
    null,
  );
  const [contributionAmount, setContributionAmount] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "in-progress" | "completed">("all");

  const filteredGoals = useMemo(() => {
    if (statusFilter === "completed") return goals.filter((g) => g.currentAmount >= g.targetAmount);
    if (statusFilter === "in-progress") return goals.filter((g) => g.currentAmount < g.targetAmount);
    return goals;
  }, [goals, statusFilter]);

  const stats = useMemo(() => {
    const totalTarget = filteredGoals.reduce((s, g) => s + g.targetAmount, 0);
    const totalSaved = filteredGoals.reduce((s, g) => s + g.currentAmount, 0);
    const completed = filteredGoals.filter(
      (g) => g.currentAmount >= g.targetAmount,
    ).length;
    return { totalTarget, totalSaved, completed, total: filteredGoals.length };
  }, [filteredGoals]);

  const handleContribution = async (goalId: string) => {
    if (contributionAmount <= 0) return;
    const goal = goals.find((g) => g.id === goalId);
    try {
      if (goal) {
        await updateSavingsGoal.mutateAsync({
          id: goal.id,
          updates: {
            currentAmount: goal.currentAmount + contributionAmount,
          },
        });
      }
      toast({
        title: "Contribution added",
        description: "Your savings goal has been updated.",
      });
      setContributionGoalId(null);
      setContributionAmount(0);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add contribution",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while adding your contribution.",
      });
    }
  };

  const isGrid = viewMode === "grid";

  return (
    <section aria-label="Savings goals" className="space-y-4" data-cy="savings-section">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Savings goals</h2>
        <Button size="sm" variant="outline" className="gap-2" onClick={onAddSavingsGoal} data-cy="savings-add">
          <Plus aria-hidden="true" className="size-4" /> Savings goal
        </Button>
      </div>
      {/* ── Summary and filter (only once there is a savings goal) ───────── */}
      {goals.length > 0 && (
      <div className="space-y-4">
        <SummaryStrip {...stats} />

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger aria-label="Filter by goal status" data-active={statusFilter !== "all"} className="h-8 data-[size=default]:h-9 w-full text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Goals</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>
      )}

      {/* ── Goals list ────────────────────────────────────────────────────── */}
      <div>
        {filteredGoals.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            title={statusFilter === "all" ? "No savings goals yet" : "No goals found"}
            description={statusFilter === "all" ? "Add a savings goal to start saving for your future and track your progress." : "No goals match the current filter."}
            action={statusFilter === "all" ? { label: "Add Goal", onClick: onAddSavingsGoal } : undefined}
          />
        ) : (
          <div
            className={cn(
              "gap-4",
              isGrid ? "grid md:grid-cols-2 lg:grid-cols-3" : "flex flex-col",
            )}
          >
            {filteredGoals.map((goal) => {
              const pct =
                goal.targetAmount > 0
                  ? (goal.currentAmount / goal.targetAmount) * 100
                  : 0;
              const isCompleted = pct >= 100;
              const remaining = goal.targetAmount - goal.currentAmount;
              const Icon = ICON_MAP[goal.icon ?? "Target"] ?? Target;

              return (
                <Card key={goal.id}>
                  <CardContent className="flex flex-col pt-4">
                    {/* Goal icon + title + % saved */}
                    <div className="flex items-center gap-2">
                      <Icon
                        aria-hidden="true"
                        className={cn("size-4 shrink-0", isCompleted ? "text-success" : "text-primary-emphasis")}
                      />
                      <h3 className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold tracking-tight">
                        {capitalizeFirst(goal.title)}
                      </h3>
                      <span className={cn("shrink-0 text-[0.9375rem] font-semibold tabular-nums", isCompleted && "text-success")}>
                        {Math.min(pct, 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
                      {fmt(goal.currentAmount)} of {fmt(goal.targetAmount)}
                    </p>

                    <Progress
                      value={Math.min(pct, 100)}
                      className={cn("mt-4 h-1.5", isCompleted ? "[&>div]:bg-success" : "[&>div]:bg-primary")}
                    />

                    {/* Meta: to go / achieved · due date, then actions */}
                    <div className="mt-3.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
                      {isCompleted ? (
                        <span className="font-medium text-success">Goal achieved</span>
                      ) : (
                        <span className="font-medium tabular-nums">{fmt(remaining)} to go</span>
                      )}
                      {goal.deadline && (
                        <>
                          <span aria-hidden="true" className="size-0.5 rounded-full bg-muted-foreground/60" />
                          <span className="truncate">Due {fmtDate(goal.deadline)}</span>
                        </>
                      )}
                      <div className="ml-auto flex shrink-0 items-center gap-0.5">
                        {!isCompleted && contributionGoalId !== String(goal.id) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1 px-2 text-xs text-primary-emphasis hover:bg-primary/10"
                            data-cy="savings-open-contribution-button"
                            onClick={() => setContributionGoalId(String(goal.id))}
                          >
                            <Plus aria-hidden="true" className="size-3.5" />
                            Add
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/6!"
                          data-cy="savings-edit-button"
                          onClick={() => {
                            navigate(`/finance/savings/edit/${goal.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="size-3.5" />
                          )}
                          <span className="sr-only">Edit savings goal</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                              data-cy="savings-delete-button"
                            >
                              <Trash2 className="size-3.5" />
                              <span className="sr-only">Delete savings goal</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete savings goal?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This savings goal and its progress will be permanently deleted.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="flex-row justify-end">
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                data-cy="savings-confirm-delete"
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={async () => {
                                  try {
                                    await deleteSavingsGoal.mutateAsync(goal.id);
                                    toast({
                                      title: "Savings goal deleted",
                                      description:
                                        "The savings goal has been removed.",
                                    });
                                  } catch (error) {
                                    toast({
                                      variant: "destructive",
                                      title: "Failed to delete savings goal",
                                      description:
                                        error instanceof Error
                                          ? error.message
                                          : "Something went wrong while deleting the savings goal.",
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

                    {/* Inline contribution entry */}
                    {!isCompleted && contributionGoalId === String(goal.id) && (
                      <div className="mt-3 flex gap-2">
                        <CurrencyInput
                          data-cy="savings-contribution-input"
                          value={contributionAmount}
                          onValueChange={setContributionAmount}
                          currency={currentCurrency}
                          placeholder="Amount"
                          containerClassName="flex-1"
                        />
                        <Button
                          size="sm"
                          data-cy="savings-contribution-add-button"
                          onClick={() => handleContribution(String(goal.id))}
                        >
                          Add
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          data-cy="savings-contribution-cancel-button"
                          onClick={() => {
                            setContributionGoalId(null);
                            setContributionAmount(0);
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
