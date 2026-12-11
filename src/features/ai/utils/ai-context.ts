import type { AnalyticsResult } from "@/lib/analytics/types";

import type { AIDomain } from "../types";

/** The analytics slices the assistant reads. Any slice may be missing until analytics have been computed. */
export type AnalyticsInput = Partial<Pick<AnalyticsResult, "finance" | "health" | "performance">>;

export interface DomainContext {
  /** Compact, labelled facts for the prompt. Empty when no data exists yet. */
  text: string;
  /** Rough token estimate (about 4 characters per token). */
  tokenEstimate: number;
  hasData: boolean;
}

/** Default budget for the facts block; keeps prompts fast on weak phones. */
export const DEFAULT_CONTEXT_TOKEN_BUDGET = 450;

export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

const num = (n: number): string => String(Math.round(n * 100) / 100);

function financeLines(a: NonNullable<AnalyticsInput["finance"]>): string[] {
  const m = a.currentMonth;
  const t = a.trend;
  const lines: string[] = [];
  if (m) {
    lines.push(
      "Period: current month",
      `Income: ${num(m.totalIncome)}`,
      `Expenses: ${num(m.totalExpense)}`,
      `Savings rate: ${num(m.savingsRate)}%`,
      `Budget used: ${num(m.budgetUtilization)}%`,
    );
    if (m.topSpendingCategory) {
      lines.push(`Top spending category: ${m.topSpendingCategory} (${num(m.topSpendingAmount)})`);
    }
    if (m.overspentCategories?.length) lines.push(`Over budget: ${m.overspentCategories.join(", ")}`);
    if (m.recurringSubscriptions?.length) lines.push(`Recurring: ${m.recurringSubscriptions.join(", ")}`);
    if (m.hiddenFees?.length) lines.push(`Possible fees: ${m.hiddenFees.join(", ")}`);
  }
  if (t) {
    lines.push(
      "Change vs last month:",
      `Income change: ${num(t.incomeDelta)}`,
      `Spending change: ${num(t.spendingDelta)}`,
      `Savings rate change: ${num(t.savingsRateDelta)} points`,
    );
  }
  return lines;
}

function healthLines(a: NonNullable<AnalyticsInput["health"]>): string[] {
  const lines: string[] = [];
  if (a.averages) {
    lines.push(
      `Average sleep: ${num(a.averages.sleep)} hours`,
      `Average steps: ${num(a.averages.steps)}`,
      `Average calories: ${num(a.averages.calories)}`,
      `Average water: ${num(a.averages.water)}`,
    );
  }
  if (a.workouts) {
    lines.push(
      `Workouts in last 7 days: ${num(a.workouts.countLast7Days)}`,
      `Calories burned in workouts: ${num(a.workouts.totalCaloriesBurned)}`,
    );
    if (a.workouts.mostFrequentType) lines.push(`Most frequent workout: ${a.workouts.mostFrequentType}`);
  }
  if (a.trends) {
    lines.push(
      "Change vs previous 7 days:",
      `Sleep change: ${num(a.trends.sleepDelta)} hours`,
      `Steps change: ${num(a.trends.stepsDelta)}`,
    );
  }
  return lines;
}

function performanceLines(a: NonNullable<AnalyticsInput["performance"]>): string[] {
  return [
    `Latest score: ${num(a.latestScore)}`,
    `Average score (30 days): ${num(a.averageScore30Days)}`,
    `Change vs previous review: ${num(a.trend)}%`,
    `Strongest metric: ${a.strongestMetric}`,
    `Weakest metric: ${a.weakestMetric}`,
  ];
}

/**
 * The analytics worker writes all-zero analytics for a user with no data yet. That is "nothing
 * to talk about", not "you spent nothing", so it must not reach the model or the shortcuts.
 */
function isEmptySlice(domain: AIDomain, analytics: AnalyticsInput): boolean {
  if (domain === "finance") {
    const m = analytics.finance?.currentMonth;
    return !m || (m.totalIncome === 0 && m.totalExpense === 0 && m.budgetUtilization === 0);
  }
  if (domain === "health") {
    const a = analytics.health;
    const averages = a?.averages;
    const noAverages = !averages || (averages.sleep === 0 && averages.steps === 0 && averages.calories === 0 && averages.water === 0);
    return noAverages && (a?.workouts?.countLast7Days ?? 0) === 0;
  }
  const p = analytics.performance;
  return !p || (p.latestScore === 0 && p.averageScore30Days === 0);
}

/**
 * Builds the grounded facts block for a domain from the analytics the app already computes.
 * Insight strings are added last and dropped first when the token budget is tight.
 */
export function buildDomainContext(
  domain: AIDomain,
  analytics: AnalyticsInput | null | undefined,
  tokenBudget: number = DEFAULT_CONTEXT_TOKEN_BUDGET,
): DomainContext {
  const slice = analytics?.[domain];
  if (!analytics || !slice || isEmptySlice(domain, analytics)) {
    return { text: "", tokenEstimate: 0, hasData: false };
  }

  const facts =
    domain === "finance"
      ? financeLines(analytics.finance!)
      : domain === "health"
        ? healthLines(analytics.health!)
        : performanceLines(analytics.performance!);

  const kept: string[] = [];
  let used = 0;
  for (const line of facts) {
    const cost = estimateTokens(line) + 1;
    if (used + cost > tokenBudget) break;
    kept.push(line);
    used += cost;
  }

  const insights = (slice.insights ?? []).filter(Boolean);
  const insightLines: string[] = [];
  if (insights.length) {
    const header = "App insights:";
    let insightUsed = estimateTokens(header) + 1;
    for (const insight of insights) {
      const line = `- ${insight}`;
      const cost = estimateTokens(line) + 1;
      if (used + insightUsed + cost > tokenBudget) break;
      insightLines.push(line);
      insightUsed += cost;
    }
    if (insightLines.length) insightLines.unshift(header);
  }

  const text = [...kept, ...insightLines].join("\n");
  return { text, tokenEstimate: estimateTokens(text), hasData: kept.length > 0 };
}
