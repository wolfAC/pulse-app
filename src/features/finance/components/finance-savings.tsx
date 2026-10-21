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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { cn } from "@/lib/utils";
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
      iconColor: "text-green-500",
    },
    {
      icon: Target,
      label: "Target",
      value: fmtCompact(totalTarget),
      iconColor: "text-blue-500",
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
    <div className="flex h-full flex-col">
      {/* ── Fixed header ──────────────────────────────────────────────────── */}
      <div className="shrink-0 space-y-4">
        <SummaryStrip {...stats} />

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger aria-label="Filter by goal status" className="h-8 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Goals</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── Goals list ────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto no-scrollbar mt-4">
        {filteredGoals.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            centered
            title={statusFilter === "all" ? "No savings goals yet" : "No goals found"}
            description={statusFilter === "all" ? "Create a savings goal to start saving for your future and track your progress." : "No goals match the current filter."}
            action={statusFilter === "all" ? { label: "Create Goal", onClick: onAddSavingsGoal } : undefined}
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
                <Card
                  key={goal.id}
                  className={cn(
                    "transition-colors",
                    isCompleted && "border-success/50 bg-success/10",
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-xl",
                            isCompleted
                              ? "bg-success/20 text-success"
                              : "bg-primary/10 text-primary",
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <CardTitle className="text-base">
                            {goal.title}
                          </CardTitle>
                          {goal.deadline && (
                            <CardDescription>
                              Due {fmtDate(goal.deadline)}
                            </CardDescription>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-transparent!"
                          data-cy="savings-edit-button"
                          onClick={() => {
                            navigate(`/finance/savings/edit/${goal.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil className="h-4 w-4" />
                          )}
                          <span className="sr-only">Edit savings goal</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                              data-cy="savings-delete-button"
                            >
                              <Trash2 className="h-4 w-4" />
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
                  </CardHeader>

                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Progress</span>
                        <span
                          className={cn(
                            "font-medium",
                            isCompleted ? "text-success" : "text-foreground",
                          )}
                        >
                          {Math.min(pct, 100).toFixed(0)}%
                        </span>
                      </div>
                      <Progress
                        value={Math.min(pct, 100)}
                        className={cn(
                          "h-3",
                          isCompleted && "[&>div]:bg-success",
                        )}
                      />
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>{fmt(goal.currentAmount)}</span>
                        <span>{fmt(goal.targetAmount)}</span>
                      </div>

                      {isCompleted ? (
                        <p className="text-center text-sm font-medium text-success">
                          🎉 Goal Achieved!
                        </p>
                      ) : (
                        <>
                          <p className="text-center text-sm text-muted-foreground">
                            {fmt(remaining)} to go
                          </p>
                          {contributionGoalId === String(goal.id) ? (
                            <div className="flex gap-2">
                              <CurrencyInput
                                data-cy="savings-contribution-input"
                                value={contributionAmount}
                                onValueChange={setContributionAmount}
                                currency={currentCurrency}
                                placeholder="Amount"
                                className="flex-1"
                              />
                              <Button
                                size="sm"
                                data-cy="savings-contribution-add-button"
                                onClick={() =>
                                  handleContribution(String(goal.id))
                                }
                              >
                                Add
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                data-cy="savings-contribution-cancel-button"
                                onClick={() => {
                                  setContributionGoalId(null);
                                  setContributionAmount(0);
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              className="w-full"
                              data-cy="savings-open-contribution-button"
                              onClick={() =>
                                setContributionGoalId(String(goal.id))
                              }
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              Add Contribution
                            </Button>
                          )}
                        </>
                      )}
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
