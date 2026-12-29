import type { AnalyticsResult, MonthlyFinance } from "@/lib/analytics/types";

import type { AIDomain } from "../types";

/** Free-text notes from the user's latest performance review (not part of the analytics worker output). */
export interface ReviewNotes {
  highlights: string[];
  blockers: string[];
  improvements: string[];
}

/** The analytics slices the assistant reads. Any slice may be missing until analytics have been computed. */
export type AnalyticsInput = Partial<Pick<AnalyticsResult, "finance" | "health" | "performance" | "habits" | "goals">> & {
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
  /** What the search found, when the facts come from it; shown under the answer to check. */
  found?: string[];
}

/** Default budget for the facts block; keeps prompts fast on weak phones. */
export const DEFAULT_CONTEXT_TOKEN_BUDGET = 450;

export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

const num = (n: number): string => String(Math.round(n * 100) / 100);

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-11" becomes "November 2026". */
export function monthLabel(month: string): string {
  const [year, m] = month.split("-");
  const name = MONTH_NAMES[Number(m) - 1];
  return name ? `${name} ${year}` : month;
}

const hasActivity = (m: Pick<MonthlyFinance, "income" | "expense">): boolean => m.income !== 0 || m.expense !== 0;

/**
 * The months the finance analytics know about. The worker puts the current month last, so the one
 * before it is "last month". Older caches have no history, so everything here may be empty.
 */
export function financeMonths(finance: AnalyticsInput["finance"] | undefined): {
  current: MonthlyFinance | null;
  previous: MonthlyFinance | null;
  all: MonthlyFinance[];
} {
  const all = finance?.monthly ?? [];
  return { current: all[all.length - 1] ?? null, previous: all[all.length - 2] ?? null, all };
}

function financeLines(a: NonNullable<AnalyticsInput["finance"]>): string[] {
  const m = a.currentMonth;
  const t = a.trend;
  const lines: string[] = [];
  const { current, previous, all } = financeMonths(a);
  const currentActive = !!m && (m.totalIncome !== 0 || m.totalExpense !== 0 || m.budgetUtilization !== 0);
  if (m && currentActive) {
    lines.push(
      current ? `Period: current month (${monthLabel(current.month)})` : "Period: current month",
      `Income: ${num(m.totalIncome)}`,
      `Expenses: ${num(m.totalExpense)}`,
      `Savings rate: ${num(m.savingsRate)}%`,
      `Budget used: ${num(m.budgetUtilization)}%`,
    );
    if (m.invested && m.invested > 0) {
      lines.push(`Put into savings and investments: ${num(m.invested)} (part of Expenses, counted as saved in the savings rate)`);
    }
    if (m.topSpendingCategory) {
      lines.push(`Top spending category: ${m.topSpendingCategory} (${num(m.topSpendingAmount)})`);
    }
    if (m.overspentCategories?.length) lines.push(`Over budget: ${m.overspentCategories.join(", ")}`);
    if (m.recurringSubscriptions?.length) lines.push(`Recurring: ${m.recurringSubscriptions.join(", ")}`);
    if (m.hiddenFees?.length) lines.push(`Possible fees: ${m.hiddenFees.join(", ")}`);
    const fixed = m.fixedCommitments;
    if (fixed && fixed.total > 0) {
      lines.push(
        `Fixed commitments (EMIs, loans, recurring payments): ${num(fixed.total)} (${num(fixed.sharePct)}% of expenses)`,
        `Income left after fixed commitments: ${num(fixed.afterCommitments)}`,
      );
      if (fixed.items.length) lines.push(`Biggest fixed payments: ${fixed.items.slice(0, 3).map((i) => `${i.name} ${num(i.amount)}`).join(", ")}`);
    }
    const nv = m.netView;
    if (nv) {
      lines.push(
        `After shared expenses and money only passed along: your spending ${num(nv.netSpending)} of ${num(nv.grossExpense)} paid out${nv.othersShare > 0 ? ` (others owe ${num(nv.othersShare)} on shared costs)` : ""}${nv.lentOut > 0 ? `, ${num(nv.lentOut)} lent out` : ""}; your income ${num(nv.netIncome)} of ${num(nv.netIncome + nv.repaymentsReceived + nv.borrowedIn)} received`,
      );
      for (const e of nv.shared) {
        lines.push(`Shared: ${e.title} ${num(e.amount)} paid, others owe ${num(e.othersShare)} (${num(e.received)} back), your net ${num(e.yourNet)}`);
      }
    }
  } else if (current) {
    lines.push(`Current month (${monthLabel(current.month)}): no transactions yet`);
  }
  if (t && currentActive) {
    lines.push(
      "Change vs last month:",
      `Income change: ${num(t.incomeDelta)}`,
      `Spending change: ${num(t.spendingDelta)}`,
      `Savings rate change: ${num(t.savingsRateDelta)} points`,
    );
  }
  // Loans: where each stands, already worked out (paid, left, next EMI), so nothing is calculated by the model.
  for (const loan of a.loans ?? []) {
    lines.push(
      loan.closed
        ? `Loan ${loan.title}: fully paid (${loan.tenureMonths} EMIs)`
        : `Loan ${loan.title}: ${loan.paidCount} of ${loan.tenureMonths} EMIs paid (${num(loan.percentDone)}% done), ${loan.emisLeft} EMIs left, ${num(loan.remainingAmount)} left to pay, EMI ${num(loan.emi)}${loan.nextEmiDate ? `, next EMI ${loan.nextEmiDate}` : ""}`,
    );
  }
  // Money owed between the user and other people (open amounts, worked out in code).
  const owedLine = (label: string, group: { total: number; people: { person: string; remaining: number }[] }) =>
    group.total > 0 ? `${label}: ${num(group.total)} (${group.people.slice(0, 4).map((p) => `${p.person} ${num(p.remaining)}`).join(", ")})` : null;
  for (const line of [owedLine("Money owed to you", a.owed?.owedToMe ?? { total: 0, people: [] }), owedLine("Money you owe people", a.owed?.iOwe ?? { total: 0, people: [] })]) {
    if (line) lines.push(line);
  }
  // Looking ahead, already worked out in code: what is owed, when it ends, next month, any shortfall.
  const out = a.outlook;
  if (out) {
    if (out.totalLeft > 0 || out.monthlyCommitments > 0) {
      lines.push(
        `Debt overview: ${num(out.totalLeft)} left to pay in total; ${num(out.monthlyCommitments)} goes out every month in fixed payments${out.debtFreeDate ? `; everything with an end date is paid by ${out.debtFreeDate}` : ""}${out.openEnded.length ? `; no end date set for ${out.openEnded.join(", ")}` : ""}`,
      );
    }
    if (out.nextMonth && (out.nextMonth.income > 0 || out.nextMonth.committed > 0)) {
      const nm = out.nextMonth;
      lines.push(
        `Forecast for ${monthLabel(nm.month)}: income ${num(nm.income)}, fixed payments ${num(nm.committed)}, everyday spending about ${num(nm.everyday)}, left ${num(nm.net)}${nm.leftPerDay !== null ? ` (${num(nm.leftPerDay)} a day after fixed payments)` : ""}`,
      );
    }
    if (out.firstShortfall) {
      const f = out.firstShortfall;
      lines.push(`Warning: balance may fall short on ${f.date} by ${num(f.shortBy)}${f.causeAmount > 0 ? ` (${f.cause} ${num(f.causeAmount)} due)` : ""}`);
    }
  }
  // Earlier months, newest first, so "last month" and named months can be answered from facts.
  for (const month of [...all].reverse().slice(1).filter(hasActivity)) {
    const label = previous && month.month === previous.month ? `Last month (${monthLabel(month.month)})` : monthLabel(month.month);
    const top = month.topSpendingCategory ? `, top category ${month.topSpendingCategory} (${num(month.topSpendingAmount)})` : "";
    lines.push(
      `${label}: income ${num(month.income)}, expenses ${num(month.expense)}, savings rate ${num(month.savingsRate)}%${top}`,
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
    if (!m) return true;
    const currentEmpty = m.totalIncome === 0 && m.totalExpense === 0 && m.budgetUtilization === 0;
    // An empty current month is not "no data" when earlier months have transactions.
    return currentEmpty && !(analytics.finance?.monthly ?? []).some(hasActivity);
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

/** "INR (₹)": the code, plus the symbol when the runtime knows one. */
export function describeCurrency(currency: string): string {
  try {
    const symbol = new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value;
    return symbol && symbol !== currency ? `${currency} (${symbol})` : currency;
  } catch {
    return currency;
  }
}

/**
 * Tells the model which currency the money figures are in. Without it the model sees bare
 * numbers and cannot know what the user chose in Settings. Only added when there are facts and
 * money is involved (finance, or facts that mix topics).
 */
export function withCurrency(context: DomainContext, domain: AIDomain, currency?: string): DomainContext {
  if (!currency || !context.hasData || (domain !== "finance" && !context.crossDomain)) return context;
  const text = `Currency: ${describeCurrency(currency)}. Money amounts below are in this currency.\n${context.text}`;
  return { ...context, text, tokenEstimate: estimateTokens(text) };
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

export const DOMAIN_TITLE: Record<AIDomain, string> = { finance: "Finance", health: "Health", performance: "Performance" };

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

/** Dashboard topics that get a written summary. Habits and goals have no chat tab, only a summary. */
export type SummaryModule = "finance" | "health" | "performance" | "habits" | "goals";

function habitsLines(a: NonNullable<AnalyticsInput["habits"]>): string[] {
  const lines = [
    `Active habits: ${a.totalActive}`,
    `Done today: ${a.completedToday} of ${a.totalActive}`,
    `Completion rate this week: ${num(a.completionRateThisWeek)}%`,
    `Longest current streak: ${a.longestCurrentStreak} days`,
  ];
  if (a.atRiskHabits.length) lines.push(`Habits at risk of breaking: ${a.atRiskHabits.slice(0, 3).join(", ")}`);
  return lines;
}

function goalsLines(a: NonNullable<AnalyticsInput["goals"]>): string[] {
  const lines = [
    `Goals: ${a.total} in total, ${a.completed} completed, ${a.inProgress} in progress`,
    `Overdue goals: ${a.overdue}`,
    `Completion rate: ${num(a.completionRate)}%`,
  ];
  if (a.nearingDeadline.length) lines.push(`Due soon: ${a.nearingDeadline.slice(0, 3).join(", ")}`);
  return lines;
}

/**
 * Grounded facts for a dashboard summary. Finance, health and performance reuse the chat context;
 * habits and goals are built here from the same analytics.
 */
export function buildSummaryContext(module: SummaryModule, analytics: AnalyticsInput | null | undefined, currency?: string): DomainContext {
  if (module === "habits" || module === "goals") {
    const slice = module === "habits" ? analytics?.habits : analytics?.goals;
    const has = module === "habits" ? (analytics?.habits?.totalActive ?? 0) > 0 : (analytics?.goals?.total ?? 0) > 0;
    if (!analytics || !slice || !has) return { text: "", tokenEstimate: 0, hasData: false };
    const lines = module === "habits" ? habitsLines(analytics.habits!) : goalsLines(analytics.goals!);
    const insights = (slice.insights ?? []).filter(Boolean);
    const text = [...lines, ...(insights.length ? ["App insights:", ...insights.map((i) => `- ${i}`)] : [])].join("\n");
    return { text, tokenEstimate: estimateTokens(text), hasData: true };
  }
  return withCurrency(buildDomainContext(module, analytics), module, currency);
}
