import type { OutlookSummary } from "@/features/finance/utils/forecast";

/** One calendar month of finance totals. */
export interface MonthlyFinance {
  /** "YYYY-MM" */
  month: string;
  income: number;
  expense: number;
  savingsRate: number;
  /** Put into savings and investments that month (counted as saved, not spent). Absent in older caches. */
  invested?: number;
  topSpendingCategory: string;
  topSpendingAmount: number;
  /** Fixed commitments (EMIs, loans, recurring payments) in that month. Absent in older caches. */
  fixed?: number;
}

/** Money that goes out on a schedule: EMIs, loan instalments and payments posted from a recurring payment. */
export interface FixedCommitments {
  total: number;
  /** Percent of the month's spending */
  sharePct: number;
  /** Income minus the commitments */
  afterCommitments: number;
  /** Biggest first, by payee */
  items: { name: string; amount: number }[];
}

/** Money owed to and by people (open amounts only). */
export interface OwedSummary {
  owedToMe: { total: number; people: { person: string; remaining: number }[] };
  iOwe: { total: number; people: { person: string; remaining: number }[] };
}

/** The month after leaving out what friends owe on shared costs and money that was only passed along. */
export interface NetViewSummary {
  grossExpense: number;
  othersShare: number;
  lentOut: number;
  netSpending: number;
  repaymentsReceived: number;
  borrowedIn: number;
  netIncome: number;
  shared: { title: string; amount: number; othersShare: number; received: number; yourNet: number }[];
}

/** Where a loan stands, worked out in code from its terms and the instalments recorded. */
export interface LoanSummary {
  title: string;
  emi: number;
  paidCount: number;
  tenureMonths: number;
  emisLeft: number;
  paidAmount: number;
  remainingAmount: number;
  totalPayable: number;
  percentDone: number;
  nextEmiDate?: string;
  closed: boolean;
}

export interface FinanceAnalytics {
  currentMonth: {
    totalIncome: number;
    totalExpense: number;
    /** Part of the expense that went into savings and investments. Absent in older caches. */
    invested?: number;
    savingsRate: number;
    topSpendingCategory: string;
    topSpendingAmount: number;
    budgetUtilization: number;
    overspentCategories: string[];
    recurringSubscriptions: string[];
    hiddenFees: string[];
    /** Absent in older caches, and when there are none this month. */
    fixedCommitments?: FixedCommitments;
    /** Absent in older caches, and when nothing was shared or passed along this month. */
    netView?: NetViewSummary;
  };
  trend: {
    savingsRateDelta: number;
    spendingDelta: number;
    incomeDelta: number;
  };
  /** The last six months, oldest first; the last entry is the current month. Absent in older caches. */
  monthly?: MonthlyFinance[];
  /** Loans that are still being paid (and ones just paid off). Absent in older caches. */
  loans?: LoanSummary[];
  /** Next month, the first shortfall and the debt-free date. Absent in older caches. */
  outlook?: OutlookSummary;
  /** Money owed to and by people. Absent in older caches. */
  owed?: OwedSummary;
  insights: string[];
}

export interface HealthAnalytics {
  averages: {
    sleep: number;
    steps: number;
    calories: number;
    water: number;
  };
  workouts: {
    countLast7Days: number;
    totalCaloriesBurned: number;
    mostFrequentType: string;
  };
  trends: {
    sleepDelta: number;
    stepsDelta: number;
  };
  insights: string[];
}

export interface HabitsAnalytics {
  totalActive: number;
  completedToday: number;
  completionRateThisWeek: number;
  longestCurrentStreak: number;
  atRiskHabits: string[];
  insights: string[];
}

export interface GoalsAnalytics {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  completionRate: number;
  nearingDeadline: string[];
  insights: string[];
}

export interface PerformanceAnalytics {
  latestScore: number;
  averageScore30Days: number;
  trend: number;
  strongestMetric: string;
  weakestMetric: string;
  insights: string[];
}

export interface LearningAnalytics {
  courses: {
    activeCount: number;
    completedCount: number;
    completionRate: number;
  };
  leetcode: {
    totalSolved: number;
    easy: number;
    medium: number;
    hard: number;
  };
  books: {
    readingNow: number;
    yearToDateCount: number;
    topCategory: string;
  };
  totalHoursCalculated: number;
  insights: string[];
}

export interface AnalyticsResult {
  finance: FinanceAnalytics;
  health: HealthAnalytics;
  habits: HabitsAnalytics;
  goals: GoalsAnalytics;
  performance: PerformanceAnalytics;
  learning: LearningAnalytics;
  updatedAt: number;
}
