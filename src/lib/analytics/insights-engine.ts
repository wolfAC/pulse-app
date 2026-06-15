import { AnalyticsResult } from "./types";
import { AIInsight } from "@/db/types";
import { generateId } from "@/lib/utils";

export interface InsightRule {
  id: string;
  category: AIInsight["category"];
  severity: AIInsight["severity"];
  evaluate: (result: AnalyticsResult) => string | null;
}

const RULES: InsightRule[] = [
  {
    id: "finance-spending-spike",
    category: "finance",
    severity: "high",
    evaluate: (res) => {
      if (res.finance.currentMonth.budgetUtilization > 120) {
        return `Spending is ${Math.round(res.finance.currentMonth.budgetUtilization)}% of budget — significant spike detected.`;
      }
      return null;
    },
  },
  {
    id: "finance-negative-cashflow",
    category: "finance",
    severity: "medium",
    evaluate: (res) => {
      if (res.finance.currentMonth.totalExpense > res.finance.currentMonth.totalIncome) {
        return "Monthly spending exceeds income. Consider adjusting budget.";
      }
      return null;
    },
  },
  {
    id: "perf-productivity-dip",
    category: "performance",
    severity: "high",
    evaluate: (res) => {
      if (res.performance.latestScore < 70) {
        return `Performance score dropped to ${res.performance.latestScore}. Time to review blockers.`;
      }
      if (res.performance.trend < -10) {
        return `Productivity score decreased by ${Math.abs(res.performance.trend)}% recently.`;
      }
      return null;
    },
  },
  {
    id: "health-low-sleep",
    category: "health",
    severity: "medium",
    evaluate: (res) => {
      if (res.health.averages.sleep < 6) {
        return `Average sleep is ${res.health.averages.sleep.toFixed(1)}h. Aim for 7-9h for better recovery.`;
      }
      return null;
    },
  },
  {
    id: "health-workout-streak",
    category: "health",
    severity: "low",
    evaluate: (res) => {
      if (res.health.workouts.countLast7Days >= 5) {
        return "Great consistency! You've worked out 5+ times this week.";
      }
      return null;
    },
  },
  {
    id: "goal-overdue",
    category: "goals",
    severity: "medium",
    evaluate: (res) => {
      if (res.goals.overdue > 0) {
        return `${res.goals.overdue} goals are overdue. Re-prioritize your focus.`;
      }
      return null;
    },
  },
  {
    id: "habits-at-risk",
    category: "habits",
    severity: "high",
    evaluate: (res) => {
      if (res.habits.atRiskHabits.length > 0) {
        return `Habit "${res.habits.atRiskHabits[0]}" is at risk of breaking. Get back on track!`;
      }
      return null;
    },
  },
];

export const InsightsEngine = {
  evaluate(result: AnalyticsResult, userEmail: string): AIInsight[] {
    const insights: AIInsight[] = [];

    for (const rule of RULES) {
      const content = rule.evaluate(result);
      if (content) {
        insights.push({
          id: generateId(),
          insightType: rule.id,
          content,
          severity: rule.severity,
          category: rule.category,
          createdAt: Date.now(),
          userEmail,
        });
      }
    }

    return insights;
  },
};
