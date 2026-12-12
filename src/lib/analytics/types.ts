/** One calendar month of finance totals. */
export interface MonthlyFinance {
  /** "YYYY-MM" */
  month: string;
  income: number;
  expense: number;
  savingsRate: number;
  topSpendingCategory: string;
  topSpendingAmount: number;
}

export interface FinanceAnalytics {
  currentMonth: {
    totalIncome: number;
    totalExpense: number;
    savingsRate: number;
    topSpendingCategory: string;
    topSpendingAmount: number;
    budgetUtilization: number;
    overspentCategories: string[];
    recurringSubscriptions: string[];
    hiddenFees: string[];
  };
  trend: {
    savingsRateDelta: number;
    spendingDelta: number;
    incomeDelta: number;
  };
  /** The last six months, oldest first; the last entry is the current month. Absent in older caches. */
  monthly?: MonthlyFinance[];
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
