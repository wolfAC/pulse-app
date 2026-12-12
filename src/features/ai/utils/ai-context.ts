import type { AnalyticsResult } from "@/lib/analytics/types";

import type { AIDomain } from "../types";

/** Free-text notes from the user's latest performance review (not part of the analytics worker output). */
export interface ReviewNotes {
  highlights: string[];
  blockers: string[];
  improvements: string[];
}

/** The analytics slices the assistant reads. Any slice may be missing until analytics have been computed. */
export type AnalyticsInput = Partial<Pick<AnalyticsResult, "finance" | "health" | "performance">> & {
  reviewNotes?: ReviewNotes | null;
};

export interface DomainContext {
  /** Compact, labelled facts for the prompt. Empty when no data exists yet. */
  text: string;
  /** Rough token estimate (about 4 characters per token). */
  tokenEstimate: number;
  hasData: boolean;
  /** True when facts from other topics were added because the question mentions them. */
  crossDomain?: boolean;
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

const NOTE_MAX_ITEMS = 3;
const NOTE_MAX_CHARS = 80;

const noteList = (label: string, items: string[] | undefined): string | null => {
  const kept = (items ?? [])
    .map((i) => i.trim().slice(0, NOTE_MAX_CHARS))
    .filter(Boolean)
    .slice(0, NOTE_MAX_ITEMS);
  return kept.length ? `${label}: ${kept.join("; ")}` : null;
};

function performanceLines(a: NonNullable<AnalyticsInput["performance"]>, notes?: ReviewNotes | null): string[] {
  const lines = [
    `Latest score: ${num(a.latestScore)}`,
    `Average score (30 days): ${num(a.averageScore30Days)}`,
    `Change vs previous review: ${num(a.trend)}%`,
    `Strongest metric: ${a.strongestMetric}`,
    `Weakest metric: ${a.weakestMetric}`,
  ];
  if (notes) {
    for (const line of [
      noteList("Latest review highlights", notes.highlights),
      noteList("Latest review blockers", notes.blockers),
      noteList("Latest review improvements", notes.improvements),
    ]) {
      if (line) lines.push(line);
    }
  }
  return lines;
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
        : performanceLines(analytics.performance!, analytics.reviewNotes);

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

const DOMAIN_TITLE: Record<AIDomain, string> = { finance: "Finance", health: "Health", performance: "Performance" };

/** Words that show a question also touches another topic. */
const DOMAIN_KEYWORDS: Record<AIDomain, RegExp> = {
  finance: /\b(spend|spent|spending|money|expenses?|budgets?|income|savings?|salary)\b/i,
  health: /\b(sleep|slept|steps|workouts?|calories|water|health|exercise|exercising)\b/i,
  performance: /\b(performance|score|reviews?|productivity|productive)\b/i,
};

/** Other topics a question mentions, in addition to the one the user is on. */
export function crossDomainsOf(domain: AIDomain, question: string): AIDomain[] {
  return (Object.keys(DOMAIN_KEYWORDS) as AIDomain[]).filter(
    (d) => d !== domain && DOMAIN_KEYWORDS[d].test(question),
  );
}

/** Per-topic budget when a question spans topics, so the prompt stays small. */
const CROSS_DOMAIN_BUDGET = 220;

/**
 * Facts for a question that spans topics ("does my sleep change how much I spend?"). Each topic
 * keeps its own labelled, budgeted block. The prompt tells the model to describe co-movement only.
 */
export function buildCrossDomainContext(
  domain: AIDomain,
  others: AIDomain[],
  analytics: AnalyticsInput | null | undefined,
): DomainContext {
  const all = [domain, ...others];
  const blocks = all
    .map((d) => ({ d, ctx: buildDomainContext(d, analytics, CROSS_DOMAIN_BUDGET) }))
    .filter((b) => b.ctx.hasData);
  const text = blocks.map((b) => `[${DOMAIN_TITLE[b.d]}]\n${b.ctx.text}`).join("\n\n");
  return { text, tokenEstimate: estimateTokens(text), hasData: blocks.length > 0, crossDomain: blocks.length > 1 };
}
