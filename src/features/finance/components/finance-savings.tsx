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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Ring } from "@/components/ui/ring";
import { ICON_MAP } from "@/features/finance/constants";
import { fmt, fmtCompact, fmtDate } from "@/features/finance/utils";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { cn, capitalizeFirst } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useDeleteSavingsGoal, useUpdateSavingsGoal } from "@/features/goals/hooks/mutations";
import { CalendarClock, Check, Pencil, PiggyBank, Plus, Target, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { SavingsSectionProps } from "../types";
import { AccordionSection } from "./commitments-accordion";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "in-progress", label: "In progress" },
  { value: "completed", label: "Done" },
] as const;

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
    const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
    const completed = goals.filter((g) => g.currentAmount >= g.targetAmount).length;
    return { totalTarget, totalSaved, completed, total: goals.length };
  }, [goals]);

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
    <AccordionSection
      id="savings"
      dataCy="savings-section"
      icon={PiggyBank}
      tone="success"
      title="Savings goals"
      summary={goals.length > 0 ? `${fmtCompact(stats.totalSaved)} saved of ${fmtCompact(stats.totalTarget)} · ${stats.completed} of ${stats.total} done` : "No goals yet"}
      summaryCy="savings-summary"
      action={
        <Button size="icon-sm" variant="outline" className="rounded-full" onClick={onAddSavingsGoal} data-cy="savings-add">
          <Plus aria-hidden="true" className="size-4" />
          <span className="sr-only">Add savings goal</span>
        </Button>
      }
    >
      {goals.length > 0 && (
        <div role="radiogroup" aria-label="Filter by goal status" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={statusFilter === f.value}
              onClick={() => setStatusFilter(f.value)}
              data-cy={`savings-filter-${f.value}`}
              className={cn(
                "h-9 rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                statusFilter === f.value ? "bg-primary/18 text-primary-emphasis ring-1 ring-inset ring-primary/25 dark:bg-primary/28" : "bg-foreground/6 text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* ── Goals list ────────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col">
        {filteredGoals.length === 0 ? (
          <EmptyState
            className="min-h-72 flex-1 py-6"
            icon={PiggyBank}
            title={statusFilter === "all" ? "No savings goals yet" : "No goals found"}
            description={statusFilter === "all" ? "Add a savings goal to start saving for your future and track your progress." : "No goals match the current filter."}
            action={statusFilter === "all" ? { label: "Add Goal", onClick: onAddSavingsGoal } : undefined}
          />
        ) : (
          <div
            className={cn(
              "gap-3",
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

              const title = capitalizeFirst(goal.title);
              const pctShown = Math.round(Math.min(pct, 100));

              return (
                <Card key={goal.id} data-cy="savings-card" className="card-tint gap-0 rounded-3xl py-0">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-center gap-4">
                      <Ring value={Math.min(pct, 100)} size={76} strokeWidth={9} label={`${title}, ${pctShown} percent saved`}>
                        <b className={cn("text-lg font-semibold tabular-nums", isCompleted && "text-success")}>{pctShown}%</b>
                      </Ring>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Icon aria-hidden="true" className={cn("size-4 shrink-0", isCompleted ? "text-success" : "text-primary-emphasis")} />
                          <h3 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">{title}</h3>
                        </div>
                        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                          <span className="font-semibold text-foreground">{fmt(goal.currentAmount)}</span> of {fmt(goal.targetAmount)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {isCompleted ? (
                            <Badge variant="success">
                              <Check aria-hidden="true" />
                              Goal achieved
                            </Badge>
                          ) : (
                            <Badge variant="soft" className="tabular-nums">
                              {fmt(remaining)} to go
                            </Badge>
                          )}
                          {goal.deadline && (
                            <Badge variant="neutral" className="font-medium">
                              <CalendarClock aria-hidden="true" />
                              Due {fmtDate(goal.deadline)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isCompleted && contributionGoalId !== String(goal.id) && (
                        <Button
                          size="sm"
                          className="gap-1.5"
                          data-cy="savings-open-contribution-button"
                          onClick={() => setContributionGoalId(String(goal.id))}
                        >
                          <Plus aria-hidden="true" className="size-4" />
                          Add money
                        </Button>
                      )}
                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="rounded-lg text-muted-foreground hover:text-foreground"
                          data-cy="savings-edit-button"
                          onClick={() => {
                            navigate(`/finance/savings/edit/${goal.id}`);
                          }}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <Pencil aria-hidden="true" className="size-4" />
                          )}
                          <span className="sr-only">Edit savings goal</span>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10!"
                              data-cy="savings-delete-button"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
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
                                      description: "The savings goal has been removed.",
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
                      <div className="flex gap-2">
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
    </AccordionSection>
  );
}
