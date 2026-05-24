"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSavingsGoals } from "@/hooks/useGoals";
import { cn } from "@/lib/utils";
import { goalsRepo } from "@/repositories/goalsRepo";
import { RootState } from "@/store/index";
import { setLoading } from "@/store/slices/app";
import { Pencil, PiggyBank, Plus, Target, Trash2, Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ICON_MAP } from "./saving-dialog";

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

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// ─── Weekly bars helper ───────────────────────────────────────────────────────
// Distributes a 0–100 progress value across 4 week buckets (same pattern as transactions)

function computeGoalWeeklyBars(
  goals: { currentAmount: number; targetAmount: number }[],
): {
  saved: number[];
  target: number[];
  completion: number[];
} {
  // Spread each goal's progress across weeks proportionally
  const savedW: [number, number, number, number] = [0, 0, 0, 0];
  const targetW: [number, number, number, number] = [0, 0, 0, 0];

  goals.forEach((g, i) => {
    const wk = Math.min(i, 3) as 0 | 1 | 2 | 3;
    savedW[wk] += g.currentAmount;
    targetW[wk] += g.targetAmount;
  });

  const maxSaved = Math.max(...savedW, 1);
  const maxTarget = Math.max(...targetW, 1);
  const completionRaw = savedW.map((v, i) =>
    targetW[i] > 0 ? Math.min(v / targetW[i], 1) : 0,
  );

  return {
    saved: savedW.map((v) => v / maxSaved),
    target: targetW.map((v) => v / maxTarget),
    completion: completionRaw,
  };
}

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
  const pct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

  const cells = [
    {
      icon: PiggyBank,
      label: "Saved",
      value: fmtCompact(totalSaved),
      color: "text-green-600",
      bgColor: "bg-green-500/10",
      iconColor: "text-green-500",
    },
    {
      icon: Target,
      label: "Target",
      value: fmtCompact(totalTarget),
      color: "text-foreground",
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      icon: Trophy,
      label: "Done",
      value: `${completed}/${total}`,
      color: "text-primary",
      bgColor: "bg-primary/10",
      iconColor: "text-primary",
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
        <div className="px-4 pb-3 pt-1">
          <Progress value={Math.min(pct, 100)} className="h-1.5" />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface SavingsSectionProps {
  viewMode: string;
  currentEmail: string;
}

const WK_LABELS = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];

// ─── Main component ───────────────────────────────────────────────────────────

export function SavingsSection({
  viewMode,
  currentEmail,
}: SavingsSectionProps) {
  const dispatch = useDispatch();
  const router = useRouter();
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const { goals: allGoals } = useSavingsGoals({
    userEmail: currentEmail,
  });
  const isMobile = useIsMobile();

  const [contributionGoalId, setContributionGoalId] = useState<string | null>(
    null,
  );
  const [contributionAmount, setContributionAmount] = useState("");

  const savingsGoals = useMemo(
    () => allGoals.filter((g) => g.userEmail === currentEmail),
    [allGoals, currentEmail],
  );

  const stats = useMemo(() => {
    const totalTarget = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
    const totalSaved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);
    const completed = savingsGoals.filter(
      (g) => g.currentAmount >= g.targetAmount,
    ).length;
    return { totalTarget, totalSaved, completed, total: savingsGoals.length };
  }, [savingsGoals]);

  // ── Weekly bars ────────────────────────────────────────────────────────────
  const weeklyBars = useMemo(
    () => computeGoalWeeklyBars(savingsGoals),
    [savingsGoals],
  );

  const overallPct =
    stats.totalTarget > 0
      ? Math.min((stats.totalSaved / stats.totalTarget) * 100, 100)
      : 0;

  const handleContribution = async (goalId: string) => {
    const amount = parseFloat(contributionAmount);
    if (isNaN(amount) || amount <= 0) return;
    const goal = savingsGoals.find((g) => g.id === goalId);
    if (goal) {
      const id = typeof goal.id === "number" ? goal.id : parseInt(goal.id, 10);
      if (!isNaN(id)) {
        await goalsRepo.updateSavingsGoal(String(id), {
          currentAmount: goal.currentAmount + amount,
        });
      }
    }
    setContributionGoalId(null);
    setContributionAmount("");
  };

  const isGrid = viewMode === "grid";

  return (
    <div className="space-y-4">
      {/* ── Summary ───────────────────────────────────────────────────────── */}
      {isMobile ? (
        <SummaryStrip {...stats} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {/* Total Saved */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-green-500/10">
                  <PiggyBank className="size-4 text-green-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total saved</p>
                  <p className="text-lg font-semibold text-green-600 leading-tight">
                    {fmt(stats.totalSaved)}
                  </p>
                </div>
              </div>

              {/* Weekly bars — saved amounts per bucket */}
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.saved.map((fill, i) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col justify-end h-full"
                  >
                    <div
                      className="w-full rounded-sm bg-green-500/10"
                      style={{ height: `${(1 - fill) * 100}%` }}
                    />
                    <div
                      className="w-full rounded-sm bg-green-500"
                      style={{ height: `${fill * 100}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>

              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {overallPct.toFixed(0)}% of total target reached
              </p>
            </CardContent>
          </Card>

          {/* Total Target */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-blue-500/10">
                  <Target className="size-4 text-blue-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total target</p>
                  <p className="text-lg font-semibold leading-tight">
                    {fmt(stats.totalTarget)}
                  </p>
                </div>
              </div>

              {/* Weekly bars — target amounts per bucket */}
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.target.map((fill, i) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col justify-end h-full"
                  >
                    <div
                      className="w-full rounded-sm bg-blue-500/10"
                      style={{ height: `${(1 - fill) * 100}%` }}
                    />
                    <div
                      className="w-full rounded-sm bg-blue-500"
                      style={{ height: `${fill * 100}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>

              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {fmt(stats.totalTarget - stats.totalSaved)} remaining across all
                goals
              </p>
            </CardContent>
          </Card>

          {/* Goals Completed — bars show per-bucket completion rate */}
          <Card>
            <CardContent className="pt-5 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10">
                  <Trophy className="size-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Goals completed
                  </p>
                  <p className="text-lg font-semibold text-primary leading-tight">
                    {stats.completed} / {stats.total}
                  </p>
                </div>
              </div>

              {/* Weekly bars — completion rate (0–1) per bucket */}
              <div className="flex gap-1.5 items-end h-9">
                {weeklyBars.completion.map((fill, i) => {
                  const isFullyDone = fill >= 1;
                  return (
                    <div
                      key={i}
                      className="flex-1 flex flex-col justify-end h-full"
                    >
                      <div
                        className={cn(
                          "w-full rounded-sm",
                          isFullyDone ? "bg-green-500/10" : "bg-primary/10",
                        )}
                        style={{ height: `${(1 - fill) * 100}%` }}
                      />
                      <div
                        className={cn(
                          "w-full rounded-sm",
                          isFullyDone ? "bg-green-500" : "bg-primary",
                        )}
                        style={{ height: `${fill * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between -mt-1">
                {WK_LABELS.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] text-muted-foreground flex-1 text-center"
                  >
                    {w}
                  </span>
                ))}
              </div>

              <div className="h-px bg-border" />
              <p className="text-xs text-muted-foreground">
                {stats.total - stats.completed} goal
                {stats.total - stats.completed !== 1 ? "s" : ""} in progress
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Goals list ────────────────────────────────────────────────────── */}
      {savingsGoals.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">
              No savings goals yet. Create one to start saving.
            </p>
            <Button
              onClick={() => {
                dispatch(setLoading(true));
                router.push("/finance/savings/add");
              }}
              disabled={isLoading}
            >
              <Plus className="mr-2 h-4 w-4" />
              {isLoading ? "Opening..." : "Create Goal"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div
          className={cn(
            "gap-4",
            isGrid ? "grid md:grid-cols-2 lg:grid-cols-3" : "flex flex-col",
          )}
        >
          {savingsGoals.map((goal) => {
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
                  isCompleted && "border-green-500/50 bg-green-50/30",
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-xl",
                          isCompleted
                            ? "bg-green-100 text-green-600"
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
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        data-cy="savings-edit-button"
                        onClick={() => {
                          dispatch(setLoading(true));
                          router.push(`/finance/savings/edit/${goal.id}`);
                        }}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          <Pencil className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        data-cy="savings-delete-button"
                        onClick={async () => {
                          const id =
                            typeof goal.id === "number"
                              ? goal.id
                              : parseInt(goal.id, 10);
                          if (!isNaN(id))
                            await goalsRepo.deleteSavingsGoal(String(id));
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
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
                          isCompleted ? "text-green-600" : "text-foreground",
                        )}
                      >
                        {Math.min(pct, 100).toFixed(0)}%
                      </span>
                    </div>
                    <Progress
                      value={Math.min(pct, 100)}
                      className={cn(
                        "h-3",
                        isCompleted && "[&>div]:bg-green-500",
                      )}
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>{fmt(goal.currentAmount)}</span>
                      <span>{fmt(goal.targetAmount)}</span>
                    </div>

                    {isCompleted ? (
                      <p className="text-center text-sm font-medium text-green-600">
                        🎉 Goal Achieved!
                      </p>
                    ) : (
                      <>
                        <p className="text-center text-sm text-muted-foreground">
                          {fmt(remaining)} to go
                        </p>
                        {contributionGoalId === String(goal.id) ? (
                          <div className="flex gap-2">
                            <Input
                              data-cy="savings-contribution-input"
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Amount"
                              value={contributionAmount}
                              onChange={(e) =>
                                setContributionAmount(e.target.value)
                              }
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
                                setContributionAmount("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            className="w-full"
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
  );
}
