import type { AIDomain } from "../types";
import type { MonthlyFinance } from "@/lib/analytics/types";

import { financeMonths, monthLabel, type AnalyticsInput } from "./ai-context";

export interface ShortcutOptions {
  /** ISO currency code (for example "INR") used to format money. Plain numbers when omitted. */
  currency?: string;
  /** What "no month named" means for this user (a taught default). This month when omitted. */
  defaultPeriod?: "this_month" | "last_month";
}

export function money(value: number, currency?: string): string {
  const rounded = Math.round(value);
  if (!currency) return rounded.toLocaleString("en-IN");
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(rounded);
  } catch {
    return rounded.toLocaleString("en-IN");
  }
}

type Rule = {
  test: RegExp;
  /** True when the answer only exists for the current month, so a default period must not apply. */
  currentOnly?: boolean;
  answer: (a: AnalyticsInput, o: ShortcutOptions, question: string) => string | null;
};

const MONTH_WORDS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6,
  july: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, sept: 9, october: 10, oct: 10,
  november: 11, nov: 11, december: 12, dec: 12,
};

/** Wording that asks about a span the monthly totals cannot answer (days, weeks, years, all time). */
const OTHER_SPAN =
  /\b(today|yesterday|this week|last week|past week|this year|last year|year to date|ytd|daily|weekly|per (day|week)|quarter|all time|overall|in total|altogether|ever|last \d+|past \d+|(last|past) (few|couple)|since\b)/i;

type Period =
  | { kind: "current" }
  | { kind: "month"; month: MonthlyFinance | null; label: string }
  | { kind: "other" };

/** Which month a finance question is about. Defaults to the current month when none is named. */
function detectPeriod(question: string, a: AnalyticsInput): Period {
  const q = question.toLowerCase();
  if (OTHER_SPAN.test(q)) return { kind: "other" };
  const { previous, all } = financeMonths(a.finance);
  if (/\b(last|previous|prior) month\b/.test(q)) {
    return previous ? { kind: "month", month: previous, label: monthLabel(previous.month) } : { kind: "other" };
  }
  const named = q.match(/\b(?:in|for|during|of)\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b(?:\s*,?\s*(\d{4}))?/);
  if (named) {
    const number = MONTH_WORDS[named[1]];
    const year = named[2];
    const found = [...all].reverse().find((m) => Number(m.month.slice(5)) === number && (!year || m.month.startsWith(year)));
    const label = found ? monthLabel(found.month) : `${named[1][0].toUpperCase()}${named[1].slice(1)}${year ? ` ${year}` : ""}`;
    return { kind: "month", month: found ?? null, label };
  }
  return { kind: "current" };
}

const hasActivity = (m: { income: number; expense: number } | null | undefined): boolean =>
  !!m && (m.income !== 0 || m.expense !== 0);

/**
 * Answers a finance question for the month it asks about. `current` handles this month from the
 * live figures; `month` handles an earlier month from the history. Returns null to hand the
 * question to the model (a span the totals cannot answer).
 */
function forPeriod(
  a: AnalyticsInput,
  question: string,
  handlers: {
    current: () => string | null;
    month: (m: MonthlyFinance, label: string) => string | null;
    /** Said when this month has nothing yet; may point at last month. */
    currentEmpty: (previous: MonthlyFinance | null) => string;
  },
): string | null {
  if (!a.finance?.currentMonth) return null;
  const period = detectPeriod(question, a);
  if (period.kind === "other") return null;
  if (period.kind === "month") {
    if (!period.month) {
      return `I only keep month-by-month totals for the last six months, and ${period.label} isn't one of them.`;
    }
    if (!hasActivity(period.month)) return `I don't have any transactions for ${period.label}.`;
    return handlers.month(period.month, period.label);
  }
  const m = a.finance.currentMonth;
  const currentActive = m.totalIncome !== 0 || m.totalExpense !== 0 || m.budgetUtilization !== 0;
  if (!currentActive) return handlers.currentEmpty(financeMonths(a.finance).previous);
  return handlers.current();
}

const FINANCE_RULES: Rule[] = [
  {
    test: /\b(top|biggest|highest|most).*\b(categor|spend)/i,
    answer: (a, o, q) =>
      forPeriod(a, q, {
        current: () => {
          const m = a.finance!.currentMonth;
          return m.topSpendingCategory
            ? `Your top spending category this month is ${m.topSpendingCategory} at ${money(m.topSpendingAmount, o.currency)}.`
            : null;
        },
        month: (m, label) =>
          m.topSpendingCategory
            ? `Your top spending category in ${label} was ${m.topSpendingCategory} at ${money(m.topSpendingAmount, o.currency)}.`
            : null,
        currentEmpty: (prev) =>
          prev?.topSpendingCategory
            ? `You have no transactions this month yet. Last month (${monthLabel(prev.month)}) your top category was ${prev.topSpendingCategory} at ${money(prev.topSpendingAmount, o.currency)}.`
            : "You have no transactions this month yet.",
      }),
  },
  {
    test: /\b(how much|what)\b(?!.*\bcategor).*\b(spen[dt]|expense|spending)\b/i,
    answer: (a, o, q) =>
      forPeriod(a, q, {
        current: () => `You've spent ${money(a.finance!.currentMonth.totalExpense, o.currency)} this month.`,
        month: (m, label) => `In ${label} you spent ${money(m.expense, o.currency)}.`,
        currentEmpty: (prev) =>
          hasActivity(prev)
            ? `You have no transactions this month yet. Last month (${monthLabel(prev!.month)}) you spent ${money(prev!.expense, o.currency)}.`
            : "You have no transactions this month yet.",
      }),
  },
  {
    test: /\b(how much|what).*\b(income|earn|earned|salary)\b/i,
    answer: (a, o, q) =>
      forPeriod(a, q, {
        current: () => `Your income this month is ${money(a.finance!.currentMonth.totalIncome, o.currency)}.`,
        month: (m, label) => `Your income in ${label} was ${money(m.income, o.currency)}.`,
        currentEmpty: (prev) =>
          hasActivity(prev)
            ? `You have no transactions this month yet. Last month (${monthLabel(prev!.month)}) your income was ${money(prev!.income, o.currency)}.`
            : "You have no transactions this month yet.",
      }),
  },
  {
    test: /\bsavings? rate\b/i,
    answer: (a, _o, q) =>
      forPeriod(a, q, {
        current: () => `Your savings rate this month is ${a.finance!.currentMonth.savingsRate}%.`,
        month: (m, label) => `Your savings rate in ${label} was ${m.savingsRate}%.`,
        currentEmpty: (prev) =>
          hasActivity(prev)
            ? `You have no transactions this month yet. Last month (${monthLabel(prev!.month)}) your savings rate was ${prev!.savingsRate}%.`
            : "You have no transactions this month yet.",
      }),
  },
  {
    test: /\b(over ?budget|overspen[dt]|exceed(ed)?.*budget|budgets? .*over)\b/i,
    currentOnly: true,
    answer: (a, _o, q) => {
      // Budgets are tracked for the current month only.
      if (!a.finance?.currentMonth || detectPeriod(q, a).kind !== "current") return null;
      const over = a.finance.currentMonth.overspentCategories;
      return over?.length
        ? `You're over budget in: ${over.join(", ")}.`
        : "None of your budgets are over this month.";
    },
  },
];

const HEALTH_RULES: Rule[] = [
  {
    test: /\b(average|avg).*\bsleep\b|\bhow (much|many hours).*\bsleep\b/i,
    answer: (a) => (a.health?.averages ? `Your average sleep is ${a.health.averages.sleep.toFixed(1)} hours.` : null),
  },
  {
    test: /\b(average|avg).*\bsteps?\b|\bhow many steps\b/i,
    answer: (a) =>
      a.health?.averages ? `Your average is ${Math.round(a.health.averages.steps).toLocaleString("en-IN")} steps a day.` : null,
  },
  {
    test: /\bworkouts?\b.*\b(week|7 days|last)\b|\bhow many workouts\b/i,
    answer: (a) =>
      a.health?.workouts ? `You logged ${a.health.workouts.countLast7Days} workouts in the last 7 days.` : null,
  },
  {
    test: /\b(average|avg)\b.*\bwater\b|\bhow much water\b/i,
    answer: (a) => (a.health?.averages ? `Your average water intake is ${a.health.averages.water}.` : null),
  },
  {
    test: /\b(average|avg)\b.*\bcalories\b/i,
    answer: (a) =>
      a.health?.averages ? `Your average calories are ${Math.round(a.health.averages.calories).toLocaleString("en-IN")}.` : null,
  },
  {
    test: /\bmost (frequent|common)\b.*\bworkout|\bfavou?rite workout\b/i,
    answer: (a) =>
      a.health?.workouts?.mostFrequentType ? `Your most frequent workout is ${a.health.workouts.mostFrequentType}.` : null,
  },
];

const PERFORMANCE_RULES: Rule[] = [
  {
    test: /\bblockers?\b/i,
    answer: (a) => {
      if (!a.performance || !a.reviewNotes) return null;
      const items = a.reviewNotes.blockers.filter(Boolean).slice(0, 3);
      return items.length ? `Blockers in your latest review: ${items.join("; ")}.` : null;
    },
  },
  {
    test: /\bhighlights?\b/i,
    answer: (a) => {
      if (!a.performance || !a.reviewNotes) return null;
      const items = a.reviewNotes.highlights.filter(Boolean).slice(0, 3);
      return items.length ? `Highlights in your latest review: ${items.join("; ")}.` : null;
    },
  },
  {
    test: /\b(latest|current|my)\b.*\bscore\b|\bwhat('s| is) my score\b/i,
    answer: (a) => (a.performance ? `Your latest performance score is ${a.performance.latestScore}.` : null),
  },
  {
    test: /\b(strongest|best)\b.*\bmetric\b/i,
    answer: (a) => (a.performance ? `Your strongest metric is ${a.performance.strongestMetric}.` : null),
  },
  {
    test: /\b(weakest|worst|lowest)\b.*\bmetric\b/i,
    answer: (a) => (a.performance ? `Your weakest metric is ${a.performance.weakestMetric}.` : null),
  },
];

const RULES: Record<AIDomain, Rule[]> = {
  finance: FINANCE_RULES,
  health: HEALTH_RULES,
  performance: PERFORMANCE_RULES,
};

/**
 * Answers common questions straight from the analytics, without calling the model.
 * Returns null when no rule applies or the data is missing.
 */
export function answerShortcut(
  domain: AIDomain,
  question: string,
  analytics: AnalyticsInput | null | undefined,
  options: ShortcutOptions = {},
): string | null {
  if (!analytics) return null;
  // "Why ...?" asks for an explanation, not one number; a shortcut would answer a different question.
  if (/^\s*why\b/i.test(question)) return null;
  // A taught "last month" default: when the question names no span, ask it about last month.
  const usesDefault =
    domain === "finance" &&
    options.defaultPeriod === "last_month" &&
    !!financeMonths(analytics.finance).previous &&
    !/\b(this|current) month\b|\bso far\b/i.test(question) &&
    detectPeriod(question, analytics).kind === "current";
  for (const rule of RULES[domain]) {
    if (rule.test.test(question)) {
      const asked = usesDefault && !rule.currentOnly ? `${question} last month` : question;
      const answer = rule.answer(analytics, options, asked);
      if (answer) return answer;
    }
  }
  return null;
}
