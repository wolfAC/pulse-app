import { AnalyticsResult } from "./types";
import { InsightsEngine } from "./insights-engine";
import {
  Transaction,
  Budget,
  Category,
  HealthEntry,
  HealthWorkout,
  Goal,
  Review,
  AIInsight
} from "@/db/types";
import { Habit, HabitCheckIn } from "@/features/habits/types";

type AnalyticsRequest =
  | { type: "COMPUTE_ALL"; requestId: string; payload: {
      transactions: Transaction[];
      budgets: Budget[];
      categories: Category[];
      healthEntries: HealthEntry[];
      healthWorkouts: HealthWorkout[];
      habits: Habit[];
      habitCheckIns: HabitCheckIn[];
      goals: Goal[];
      reviews: Review[];
    } }
  | { type: "GENERATE_INSIGHTS"; requestId: string; payload: { userEmail: string; stats: AnalyticsResult } };

type AnalyticsResponse =
  | { type: "RESULT"; requestId: string; payload: AnalyticsResult }
  | { type: "INSIGHTS_GENERATED"; requestId: string; payload: AIInsight[] }
  | { type: "ERROR"; requestId: string; message: string }
  | { type: "PROGRESS"; requestId: string; percent: number };

self.onmessage = async (e: MessageEvent<AnalyticsRequest>) => {
  const request = e.data;
  const { type, requestId, payload } = request;

  try {
    if (type === "COMPUTE_ALL") {
      const result: AnalyticsResult = {
        finance: computeFinance(payload),
        health: computeHealth(payload),
        habits: computeHabits(payload),
        goals: computeGoals(payload),
        performance: computePerformance(payload),
        updatedAt: Date.now(),
      };

      self.postMessage({
        type: "RESULT",
        requestId,
        payload: result,
      });
    } else if (type === "GENERATE_INSIGHTS") {
      const insights = InsightsEngine.evaluate(payload.stats, payload.userEmail);
      self.postMessage({
        type: "INSIGHTS_GENERATED",
        requestId,
        payload: insights,
      });
    }
  } catch (error: unknown) {
    self.postMessage({
      type: "ERROR",
      requestId,
      message: error instanceof Error ? error.message : "An unknown error occurred",
    });
  }
};

function computeFinance(payload: {
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
}) {
  const { transactions, budgets, categories } = payload;
  const now = new Date();
  const currentMonthStr = now.toISOString().slice(0, 7);
  const prevMonthDate = new Date(new Date().setMonth(now.getMonth() - 1));
  const prevMonthStr = prevMonthDate.toISOString().slice(0, 7);

  const monthTx = (month: string) => transactions.filter((tx) =>
    new Date(tx.createdAt).toISOString().slice(0, 7) === month
  );

  const currTxs = monthTx(currentMonthStr);
  const prevTxs = monthTx(prevMonthStr);

  const income = (txs: Transaction[]) => txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = (txs: Transaction[]) => txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const currIncome = income(currTxs);
  const currExpense = expense(currTxs);
  const prevIncome = income(prevTxs);
  const prevExpense = expense(prevTxs);

  const savingsRate = currIncome > 0 ? Math.round(((currIncome - currExpense) / currIncome) * 100) : 0;
  const prevSavingsRate = prevIncome > 0 ? Math.round(((prevIncome - prevExpense) / prevIncome) * 100) : 0;

  const catSpending: Record<string, number> = {};
  currTxs.filter((t) => t.type === "expense").forEach((t) => {
    const cat = categories.find((c) => c.id === t.categoryId)?.name || "Other";
    catSpending[cat] = (catSpending[cat] || 0) + t.amount;
  });
  const topCat = Object.entries(catSpending).sort((a, b) => b[1] - a[1])[0] || ["None", 0];

  const totalBudgetLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const budgetUtilization = totalBudgetLimit > 0 ? Math.round((currExpense / totalBudgetLimit) * 100) : 0;
  const overspentCategories = categories
    .filter((cat) => {
      const budget = budgets.find((b) => b.categoryId === cat.id);
      const spent = currTxs.filter((t) => t.categoryId === cat.id && t.type === "expense").reduce((s, t) => s + t.amount, 0);
      return budget && spent > budget.limit;
    })
    .map((c) => c.name);

  const subscriptions: string[] = [];
  const groups: Record<string, number[]> = {};
  transactions.forEach((t) => {
    const key = `${(t.counterParty || "").toLowerCase().trim()}_${Math.abs(t.amount)}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(t.createdAt);
  });

  for (const [key, dates] of Object.entries(groups)) {
    if (dates.length >= 2) {
      const sorted = dates.sort((a, b) => a - b);
      let consistent = true;
      for (let i = 1; i < sorted.length; i++) {
        const diff = sorted[i] - sorted[i-1];
        const days = diff / (1000 * 60 * 60 * 24);
        if (days < 27 || days > 33) {
          consistent = false;
          break;
        }
      }
      if (consistent) {
        const tx = transactions.find((t) => `${(t.counterParty || "").toLowerCase().trim()}_${Math.abs(t.amount)}` === key);
        subscriptions.push(tx?.counterParty || "Unknown");
      }
    }
  }

  const feeRegex = /\b(chg|charge|penalty|fine|maintenance|sms.*alert|gst|tax)\b/i;
  const hiddenFees = transactions
    .filter((t) => t.type === "expense" && feeRegex.test((t.note || "") + " " + (t.counterParty || "")))
    .map((t) => t.note || t.counterParty || "Unknown Fee");

  const insights: string[] = [];
  if (overspentCategories.length > 0) {
    insights.push(`Spending over budget in ${overspentCategories[0]} this month`);
  }
  if (currExpense > currIncome) {
    insights.push("Negative cash flow — spending exceeds income");
  }
  if (subscriptions.length > 0) {
    insights.push(`${subscriptions.length} recurring subscriptions detected this month`);
  }
  if (insights.length < 3 && savingsRate > prevSavingsRate) {
    insights.push(`Savings rate up ${savingsRate - prevSavingsRate}% vs last month`);
  }

  return {
    currentMonth: {
      totalIncome: currIncome,
      totalExpense: currExpense,
      savingsRate,
      topSpendingCategory: topCat[0],
      topSpendingAmount: topCat[1],
      budgetUtilization,
      overspentCategories,
      recurringSubscriptions: subscriptions,
      hiddenFees,
    },
    trend: {
      savingsRateDelta: savingsRate - prevSavingsRate,
      spendingDelta: currExpense - prevExpense,
      incomeDelta: currIncome - prevIncome,
    },
    insights: insights.slice(0, 3),
  };
}

function computeHealth(payload: {
  healthEntries: HealthEntry[];
  healthWorkouts: HealthWorkout[];
}) {
  const { healthEntries, healthWorkouts } = payload;
  const now = Date.now();

  const entriesByType: Record<string, HealthEntry[]> = {};
  healthEntries.forEach((e) => {
    if (!entriesByType[e.type]) entriesByType[e.type] = [];
    entriesByType[e.type].push(e);
  });

  const calcAvg = (type: string) => {
    const list = entriesByType[type] || [];
    if (list.length === 0) return 0;
    return list.reduce((s, e) => s + e.value, 0) / list.length;
  };

  const averages = {
    sleep: calcAvg("sleep"),
    steps: calcAvg("steps"),
    calories: calcAvg("calories"),
    water: calcAvg("water"),
  };

  const last7Days = healthWorkouts.filter((w) => w.createdAt > now - 7 * 24 * 60 * 60 * 1000);
  const totalCalories = last7Days.reduce((s, w) => s + (w.caloriesBurned || 0), 0);

  const workoutTypes: Record<string, number> = {};
  last7Days.forEach((w) => {
    workoutTypes[w.type] = (workoutTypes[w.type] || 0) + 1;
  });
  const mostFrequent = Object.entries(workoutTypes).sort((a, b) => b[1] - a[1])[0]?.[0] || "None";

  const insights: string[] = [];
  if (averages.sleep < 6) insights.push(`Averaging ${averages.sleep.toFixed(1)}h sleep — below 7h target`);
  if (averages.steps < 5000) insights.push(`Averaging ${Math.round(averages.steps)} steps — below 8k daily target`);
  if (last7Days.length === 0) insights.push("No workouts logged this week");
  if (insights.length < 3 && last7Days.length > 0) insights.push(`${last7Days.length} workouts this week`);

  return {
    averages,
    workouts: {
      countLast7Days: last7Days.length,
      totalCaloriesBurned: totalCalories,
      mostFrequentType: mostFrequent,
    },
    trends: { sleepDelta: 0, stepsDelta: 0 },
    insights: insights.slice(0, 3),
  };
}

function computeHabits(payload: {
  habits: Habit[];
  habitCheckIns: HabitCheckIn[];
}) {
  const { habits, habitCheckIns } = payload;
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  const activeHabits = habits.filter((h) => !h.isArchived && !h.deleted);
  const completedToday = habitCheckIns.filter((c) =>
    new Date(c.date).toISOString().split("T")[0] === todayStr
  ).length;

  const atRisk: string[] = [];
  activeHabits.forEach((h) => {
    const lastCheckIn = habitCheckIns
      .filter((c) => c.habitId === h.id)
      .sort((a, b) => b.date - a.date)[0];
    if (!lastCheckIn || (now.getTime() - lastCheckIn.date > 3 * 24 * 60 * 60 * 1000)) {
      atRisk.push(h.name);
    }
  });

  const insights: string[] = [];
  if (atRisk.length > 0) insights.push(`${atRisk[0]} missed last 3 days — at risk`);

  return {
    totalActive: activeHabits.length,
    completedToday,
    completionRateThisWeek: 0,
    longestCurrentStreak: 0,
    atRiskHabits: atRisk,
    insights: insights.slice(0, 3),
  };
}

function computeGoals(payload: {
  goals: Goal[];
}) {
  const { goals } = payload;
  const now = Date.now();

  const total = goals.length;
  const completed = goals.filter((g) => g.status === "completed").length;
  const inProgress = goals.filter((g) => g.status === "active").length;
  const overdue = goals.filter((g) => g.dueDate && new Date(g.dueDate).getTime() < now && g.status !== "completed").length;

  const nearingDeadline: string[] = goals
    .filter((g) => g.dueDate && (new Date(g.dueDate).getTime() - now < 7 * 24 * 60 * 60 * 1000) && g.status !== "completed")
    .map((g) => g.title);

  const insights: string[] = [];
  if (overdue > 0) insights.push(`${overdue} goals are overdue — focus needed`);
  if (nearingDeadline.length > 0) insights.push(`Goal "${nearingDeadline[0]}" is due soon`);

  return {
    total,
    completed,
    inProgress,
    overdue,
    completionRate: total > 0 ? (completed / total) * 100 : 0,
    nearingDeadline,
    insights: insights.slice(0, 3),
  };
}

function computePerformance(payload: {
  reviews: Review[];
}) {
  const { reviews } = payload;
  const sorted = [...reviews].sort((a, b) => b.createdAt - a.createdAt);
  const latest = sorted[0];
  const previous = sorted[1];
  const score = latest?.overallScore ?? 0;
  const trend = previous ? Math.round(((score - previous.overallScore) / previous.overallScore) * 100) : 0;

  const metrics = latest?.metrics || { productivity: 0, quality: 0, communication: 0, learning: 0 };
  const entries = Object.entries(metrics) as [string, number][];
  const strongest = entries.sort((a, b) => b[1] - a[1])[0]?.[0] || "None";
  const weakest = entries.sort((a, b) => a[1] - b[1])[0]?.[0] || "None";

  const insights: string[] = [];
  if (trend < -10) insights.push(`Productivity score dropped ${Math.abs(trend)}% vs last week`);
  if (trend > 10) insights.push(`Productivity score rose ${trend}% — keep it up!`);

  return {
    latestScore: score,
    averageScore30Days: sorted.length > 0 ? sorted.reduce((s, r) => s + r.overallScore, 0) / sorted.length : 0,
    trend,
    strongestMetric: strongest,
    weakestMetric: weakest,
    insights: insights.slice(0, 3),
  };
}
