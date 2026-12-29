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
  Loan,
  RecurringTransaction,
  Debt,
} from "@/db/types";
import { isFixedCommitment, isLoanPayment } from "@/features/finance/utils/commitments";
import { INVESTMENT_NAME, isInvestment } from "@/features/finance/utils/investments";
import { netViews, owedByMeList, settledAmounts, summarizeDebts } from "@/features/finance/utils/debts";
import { buildOutlook, forecastLoan, summarizeOutlook } from "@/features/finance/utils/forecast";
import { loanProgress } from "@/features/finance/utils/loan";
import { todayLocal } from "@/features/finance/utils/recurrence";
import { Habit, HabitCheckIn } from "@/features/habits/types";
import { LearningItem } from "@/features/learning/types";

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
      learningItems: LearningItem[];
      loans?: Loan[];
      recurring?: RecurringTransaction[];
      debts?: Debt[];
      /** Money in the bank on `asOf` (a device preference), when the user has set it */
      cashBalance?: { amount: number; asOf: string } | null;
    } }
  | { type: "GENERATE_INSIGHTS"; requestId: string; payload: { userEmail: string; stats: AnalyticsResult } };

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
        learning: computeLearning(payload.learningItems),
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
      payload: { error: error instanceof Error ? error.message : "An unknown error occurred" },
    });
  }
};

function computeFinance(payload: {
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
  loans?: Loan[];
  recurring?: RecurringTransaction[];
  debts?: Debt[];
  cashBalance?: { amount: number; asOf: string } | null;
}) {
  const { transactions, budgets, categories, loans = [], recurring = [], debts = [], cashBalance = null } = payload;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const currentMonthStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${pad(prevMonthDate.getMonth() + 1)}`;

  const monthTx = (month: string) => transactions.filter((tx) => {
    const key = tx.transactionDate
      ? tx.transactionDate.slice(0, 7)
      : new Date(tx.createdAt).toISOString().slice(0, 7);
    return key === month;
  });

  const currTxs = monthTx(currentMonthStr);
  const prevTxs = monthTx(prevMonthStr);

  const income = (txs: Transaction[]) => txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = (txs: Transaction[]) => txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const currIncome = income(currTxs);
  const currExpense = expense(currTxs);
  const prevIncome = income(prevTxs);
  const prevExpense = expense(prevTxs);

  // Money put into savings and investments is kept, not spent: it counts towards the
  // savings rate, and is left out of "top spending category".
  const invested = (txs: Transaction[]) => txs.filter(isInvestment).reduce((s, t) => s + t.amount, 0);
  const currInvested = invested(currTxs);
  const prevInvested = invested(prevTxs);
  const savingsRateOf = (inc: number, exp: number, inv: number) =>
    inc > 0 ? Math.round(((inc - (exp - inv)) / inc) * 100) : 0;
  const savingsRate = savingsRateOf(currIncome, currExpense, currInvested);
  const prevSavingsRate = savingsRateOf(prevIncome, prevExpense, prevInvested);

  // Transactions carry their category by name (the old category table is not used).
  const categoryName = (t: Transaction) =>
    t.category || categories.find((c) => c.id === t.categoryId)?.name || "Other";

  const catSpending: Record<string, number> = {};
  currTxs.filter((t) => t.type === "expense" && !isInvestment(t)).forEach((t) => {
    const cat = categoryName(t);
    catSpending[cat] = (catSpending[cat] || 0) + t.amount;
  });
  const topCat = Object.entries(catSpending).sort((a, b) => b[1] - a[1])[0] || ["None", 0];

  // This month's budgets only, each against what was spent in its own category.
  const monthBudgets = budgets.filter((b) => b.month === currentMonthStr);
  const spentIn = (category: string) =>
    currTxs.filter((t) => t.type === "expense" && categoryName(t) === category).reduce((s, t) => s + t.amount, 0);
  const totalBudgetLimit = monthBudgets.reduce((s, b) => s + b.limit, 0);
  const totalBudgetSpent = monthBudgets.reduce((s, b) => s + spentIn(b.category), 0);
  const budgetUtilization = totalBudgetLimit > 0 ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100) : 0;
  // A savings and investments budget is a target to reach, so going over it is not "overspending".
  const overspentCategories = monthBudgets
    .filter((b) => b.category !== INVESTMENT_NAME && spentIn(b.category) > b.limit)
    .map((b) => b.category);

  const subscriptions: string[] = [];
  const groups: Record<string, number[]> = {};
  transactions.forEach((t) => {
    // An EMI or loan instalment repeats every month but isn't a subscription.
    if (isLoanPayment(t)) return;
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

  // Fixed commitments: EMIs, loan instalments and payments posted from a recurring payment.
  const fixedIn = (txs: Transaction[]) => txs.filter(isFixedCommitment).reduce((s, t) => s + t.amount, 0);
  const fixedByPayee: Record<string, number> = {};
  currTxs.filter(isFixedCommitment).forEach((t) => {
    const name = (t.counterParty || "").trim() || t.category || "Other";
    fixedByPayee[name] = (fixedByPayee[name] || 0) + t.amount;
  });
  const fixedTotal = fixedIn(currTxs);
  const fixedCommitments = fixedTotal > 0
    ? {
        total: fixedTotal,
        sharePct: currExpense > 0 ? Math.round((fixedTotal / currExpense) * 100) : 0,
        afterCommitments: currIncome - fixedTotal,
        items: Object.entries(fixedByPayee).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, amount]) => ({ name, amount })),
      }
    : undefined;

  // Where each loan stands, from the instalments recorded against it.
  const loanSummaries = loans
    .filter((l) => !l.deleted)
    .map((l) => {
      const paidTx = transactions.filter((t) => t.loanId === l.id);
      const p = loanProgress(l, { count: paidTx.length, amount: paidTx.reduce((s, t) => s + t.amount, 0) });
      return {
        title: l.title,
        emi: l.emiAmount,
        paidCount: p.paidCount,
        tenureMonths: l.tenureMonths,
        emisLeft: p.remainingInstalments,
        paidAmount: p.paidAmount,
        remainingAmount: p.remainingAmount,
        totalPayable: p.totalPayable,
        percentDone: p.percentDone,
        nextEmiDate: p.nextEmiDate,
        closed: p.closed,
      };
    });

  // Money owed to and by people, and the month without shared costs or money only passed along.
  const liveDebts = debts.filter((d) => !d.deleted);
  const owed = liveDebts.length > 0 ? summarizeDebts(liveDebts, transactions) : undefined;
  const settledNow = settledAmounts(liveDebts, transactions);
  const net = liveDebts.length > 0 ? netViews(currTxs, liveDebts, transactions) : null;
  const netView =
    net && (net.shared.length > 0 || net.lentOut > 0 || net.repaymentsReceived > 0 || net.borrowedIn > 0)
      ? {
          grossExpense: net.grossExpense,
          othersShare: net.othersShare,
          lentOut: net.lentOut,
          netSpending: net.netSpending,
          repaymentsReceived: net.repaymentsReceived,
          borrowedIn: net.borrowedIn,
          netIncome: net.netIncome,
          shared: net.shared.slice(0, 3).map((e) => ({ title: e.title, amount: e.amount, othersShare: e.othersShare, received: e.received, yourNet: e.yourNet })),
        }
      : undefined;

  // Looking ahead: next month, the first day the balance may run short, and the debt-free date.
  const liveLoans = loans.filter((l) => !l.deleted);
  const outlook =
    liveLoans.length > 0 || recurring.some((r) => !r.deleted && r.isActive) || liveDebts.length > 0
      ? summarizeOutlook(
          buildOutlook({
            today: todayLocal(),
            horizonMonths: 3,
            startingBalance: cashBalance?.amount ?? null,
            balanceAsOf: cashBalance?.asOf ?? null,
            recurring: recurring.filter((r) => !r.deleted),
            owedByMe: owedByMeList(liveDebts, settledNow),
            loans: liveLoans.map((l) => {
              const paidTx = transactions.filter((t) => t.loanId === l.id);
              return forecastLoan(l, { count: paidTx.length, amount: paidTx.reduce((s, t) => s + t.amount, 0) });
            }),
            transactions,
          }),
          cashBalance !== null,
        )
      : undefined;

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

  // The last six months (oldest first, current month last), so questions about earlier months
  // can be answered without the model doing any arithmetic.
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const txs = monthTx(month);
    const inc = income(txs);
    const exp = expense(txs);
    const inv = invested(txs);
    const byCategory: Record<string, number> = {};
    txs.filter((t) => t.type === "expense" && !isInvestment(t)).forEach((t) => {
      const name = categoryName(t);
      byCategory[name] = (byCategory[name] || 0) + t.amount;
    });
    const top = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0] || ["", 0];
    return {
      month,
      income: inc,
      expense: exp,
      savingsRate: savingsRateOf(inc, exp, inv),
      invested: inv,
      topSpendingCategory: top[0],
      topSpendingAmount: top[1],
      fixed: fixedIn(txs),
    };
  });

  return {
    currentMonth: {
      totalIncome: currIncome,
      totalExpense: currExpense,
      invested: currInvested,
      savingsRate,
      topSpendingCategory: topCat[0],
      topSpendingAmount: topCat[1],
      budgetUtilization,
      overspentCategories,
      recurringSubscriptions: subscriptions,
      hiddenFees,
      fixedCommitments,
      netView,
    },
    trend: {
      savingsRateDelta: savingsRate - prevSavingsRate,
      spendingDelta: currExpense - prevExpense,
      incomeDelta: currIncome - prevIncome,
    },
    monthly,
    loans: loanSummaries,
    outlook,
    owed,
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

  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const fourteenDaysAgo = now - 14 * 24 * 60 * 60 * 1000;

  const current7Days = healthEntries.filter((e) => e.createdAt > sevenDaysAgo);
  const prior7Days = healthEntries.filter((e) => e.createdAt > fourteenDaysAgo && e.createdAt <= sevenDaysAgo);

  const periodAvg = (entries: HealthEntry[], type: string) => {
    const typed = entries.filter((e) => e.type === type);
    if (typed.length === 0) return null;
    return typed.reduce((s, e) => s + e.value, 0) / typed.length;
  };

  const currSleep = periodAvg(current7Days, "sleep");
  const prevSleep = periodAvg(prior7Days, "sleep");
  const sleepDelta = currSleep !== null && prevSleep !== null
    ? Math.round((currSleep - prevSleep) * 10) / 10
    : 0;

  const currSteps = periodAvg(current7Days, "steps");
  const prevSteps = periodAvg(prior7Days, "steps");
  const stepsDelta = currSteps !== null && prevSteps !== null
    ? Math.round((currSteps - prevSteps) * 10) / 10
    : 0;

  const insights: string[] = [];
  // An average of nothing is 0, which is "below target". Only say so when something was logged.
  if ((entriesByType.sleep?.length ?? 0) > 0 && averages.sleep < 6) insights.push(`Averaging ${averages.sleep.toFixed(1)}h sleep — below 7h target`);
  if ((entriesByType.steps?.length ?? 0) > 0 && averages.steps < 5000) insights.push(`Averaging ${Math.round(averages.steps)} steps — below 8k daily target`);
  if (last7Days.length === 0) insights.push("No workouts logged this week");
  if (insights.length < 3 && last7Days.length > 0) insights.push(`${last7Days.length} workouts this week`);

  return {
    averages,
    workouts: {
      countLast7Days: last7Days.length,
      totalCaloriesBurned: totalCalories,
      mostFrequentType: mostFrequent,
    },
    trends: { sleepDelta, stepsDelta },
    insights: insights.slice(0, 3),
  };
}

function computeHabits(payload: {
  habits: Habit[];
  habitCheckIns: HabitCheckIn[];
}) {
  const { habits, habitCheckIns } = payload;
  const now = new Date();
  // Start of today (local midnight)
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayDayOfWeek = todayLocal.getDay(); // 0=Sun, 1=Mon,...
  // Monday as start of week: days since Monday (Mon=1 → offset 1, Sun=0 → offset 6)
  const daysSinceMonday = (todayDayOfWeek + 6) % 7;
  const weekStart = new Date(todayLocal.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000);

  const localDateStr = (ts: number) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const todayStr = localDateStr(todayLocal.getTime());

  const activeHabits = habits.filter((h) => !h.isArchived && !h.deleted);
  // Build a Set of check-in date strings per habit for fast lookup
  const checkInDates: Record<string, Set<string>> = {};
  habitCheckIns.forEach((c) => {
    if (!checkInDates[c.habitId]) checkInDates[c.habitId] = new Set();
    checkInDates[c.habitId].add(localDateStr(c.date));
  });

  // Out of `totalActive`, so an archived habit that was done today doesn't count.
  const completedToday = activeHabits.filter((h) => checkInDates[h.id]?.has(todayStr)).length;

  // completionRateThisWeek
  let totalExpected = 0;
  let totalActual = 0;
  activeHabits.forEach((h) => {
    const dates = checkInDates[h.id] ?? new Set<string>();
    if (h.frequency === "daily") {
      // Expected: Mon through today inclusive = daysSinceMonday + 1 days
      const expectedDays = daysSinceMonday + 1;
      totalExpected += expectedDays;
      for (let i = 0; i <= daysSinceMonday; i++) {
        const d = new Date(weekStart.getTime() + i * 24 * 60 * 60 * 1000);
        if (dates.has(localDateStr(d.getTime()))) totalActual += 1;
      }
    } else if (h.frequency === "weekly") {
      // Expected: once per week (1 check-in any day this week)
      totalExpected += 1;
      for (let i = 0; i <= daysSinceMonday; i++) {
        const d = new Date(weekStart.getTime() + i * 24 * 60 * 60 * 1000);
        if (dates.has(localDateStr(d.getTime()))) { totalActual += 1; break; }
      }
    } else if (h.frequency === "custom" && h.frequencyDays && h.frequencyDays.length > 0) {
      // frequencyDays: array of day numbers 0-6 where 0=Sunday
      // Count how many of those days have passed (Mon..today) this week
      for (let i = 0; i <= daysSinceMonday; i++) {
        const d = new Date(weekStart.getTime() + i * 24 * 60 * 60 * 1000);
        const dow = d.getDay();
        if (h.frequencyDays.includes(dow)) {
          totalExpected += 1;
          if (dates.has(localDateStr(d.getTime()))) totalActual += 1;
        }
      }
    }
  });
  const completionRateThisWeek = totalExpected > 0
    ? Math.min(100, Math.round((totalActual / totalExpected) * 100))
    : 0;

  // longestCurrentStreak: for daily habits only, consecutive days ending today
  let longestCurrentStreak = 0;
  activeHabits.forEach((h) => {
    if (h.frequency !== "daily") return;
    const dates = checkInDates[h.id] ?? new Set<string>();
    let streak = 0;
    let cursor = new Date(todayLocal);
    while (dates.has(localDateStr(cursor.getTime()))) {
      streak += 1;
      cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    }
    if (streak > longestCurrentStreak) longestCurrentStreak = streak;
  });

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
    completionRateThisWeek,
    longestCurrentStreak,
    atRiskHabits: atRisk,
    insights: insights.slice(0, 3),
  };
}

function computeGoals(payload: {
  goals: Goal[];
}) {
  const { goals } = payload;
  const now = Date.now();

  const parseLocalEndOfDay = (dateStr: string): number => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  };

  const total = goals.length;
  const completed = goals.filter((g) => g.status === "completed").length;
  const inProgress = goals.filter((g) => g.status === "active").length;
  const overdue = goals.filter((g) => {
    if (!g.dueDate || g.status === "completed") return false;
    return parseLocalEndOfDay(g.dueDate) < now;
  }).length;

  const nearingDeadline: string[] = goals
    .filter((g) => {
      if (!g.dueDate || g.status === "completed") return false;
      const endOfDay = parseLocalEndOfDay(g.dueDate);
      return endOfDay >= now && endOfDay - now < 7 * 24 * 60 * 60 * 1000;
    })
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

function computeLearning(learningItems: LearningItem[]) {
  const active = learningItems.filter((i) => !i.deleted);

  const courseItems = active.filter((i) => i.type === "course" || i.type === "certification");
  const activeCount = courseItems.filter((i) =>
    i.status === "in-progress" || i.status === "studying"
  ).length;
  const completedCount = courseItems.filter((i) =>
    i.status === "completed" || i.status === "passed"
  ).length;
  const completionRate = courseItems.length > 0
    ? Math.round((completedCount / courseItems.length) * 100)
    : 0;

  const lcItems = active.filter((i) => i.type === "problem-solving" && i.status === "solved");
  const easy = lcItems.filter((i) => i.difficulty === "easy").length;
  const medium = lcItems.filter((i) => i.difficulty === "medium").length;
  const hard = lcItems.filter((i) => i.difficulty === "hard").length;

  const bookItems = active.filter((i) => i.type === "book");
  const readingNow = bookItems.filter((i) => i.status === "in-progress").length;
  const currentYear = new Date().getFullYear();
  const yearToDateCount = bookItems.filter(
    (i) => i.status === "completed" && i.completedDate != null &&
      new Date(i.completedDate).getFullYear() === currentYear,
  ).length;
  const catCounts: Record<string, number> = {};
  bookItems.forEach((i) => {
    const cat = i.category ?? "Uncategorized";
    catCounts[cat] = (catCounts[cat] ?? 0) + 1;
  });
  const topCategory = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "None";

  const totalHoursCalculated = Math.round(
    active.reduce((sum, i) => {
      if (i.completedHours) return sum + i.completedHours;
      if (i.studyHours) return sum + i.studyHours;
      if (i.timeSpentMins) return sum + i.timeSpentMins / 60;
      if (i.watchedMins) return sum + i.watchedMins / 60;
      return sum;
    }, 0) * 10,
  ) / 10;

  const insights: string[] = [];
  if (activeCount > 3) {
    insights.push("Juggling multiple active courses — focus down one path to prevent fatigue.");
  }
  if (easy > 8 && medium === 0 && hard === 0) {
    insights.push("Algorithmic foundations look solid. Try moving up to a Medium challenge.");
  }

  return {
    courses: { activeCount, completedCount, completionRate },
    leetcode: { totalSolved: easy + medium + hard, easy, medium, hard },
    books: { readingNow, yearToDateCount, topCategory },
    totalHoursCalculated,
    insights,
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
