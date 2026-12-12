import type { AIDomain } from "../types";
import type { AnalyticsInput } from "./ai-context";

export interface ShortcutOptions {
  /** ISO currency code (for example "INR") used to format money. Plain numbers when omitted. */
  currency?: string;
}

function money(value: number, currency?: string): string {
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
  answer: (a: AnalyticsInput, o: ShortcutOptions) => string | null;
};

const FINANCE_RULES: Rule[] = [
  {
    test: /\b(how much|what).*\b(spen[dt]|expense|spending)\b.*\b(this month|so far|current)?/i,
    answer: (a, o) =>
      a.finance?.currentMonth
        ? `You've spent ${money(a.finance.currentMonth.totalExpense, o.currency)} this month.`
        : null,
  },
  {
    test: /\b(how much|what).*\b(income|earn|earned|salary)\b/i,
    answer: (a, o) =>
      a.finance?.currentMonth
        ? `Your income this month is ${money(a.finance.currentMonth.totalIncome, o.currency)}.`
        : null,
  },
  {
    test: /\bsavings? rate\b/i,
    answer: (a) =>
      a.finance?.currentMonth ? `Your savings rate this month is ${a.finance.currentMonth.savingsRate}%.` : null,
  },
  {
    test: /\b(top|biggest|highest|most).*\b(categor|spend)/i,
    answer: (a, o) => {
      const m = a.finance?.currentMonth;
      return m?.topSpendingCategory
        ? `Your top spending category this month is ${m.topSpendingCategory} at ${money(m.topSpendingAmount, o.currency)}.`
        : null;
    },
  },
  {
    test: /\b(over ?budget|overspen[dt]|exceed(ed)?.*budget|budgets? .*over)\b/i,
    answer: (a) => {
      const over = a.finance?.currentMonth?.overspentCategories;
      if (!a.finance?.currentMonth) return null;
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
  for (const rule of RULES[domain]) {
    if (rule.test.test(question)) {
      const answer = rule.answer(analytics, options);
      if (answer) return answer;
    }
  }
  return null;
}
