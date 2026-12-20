import type { InsightModule } from "./focus";

export interface InsightAction {
  label: string;
  href: string;
}

const ask = (domain: "finance" | "health" | "performance", question: string) =>
  `/assistant?domain=${domain}&q=${encodeURIComponent(question)}`;

/**
 * What to offer next to an insight. The insight text is written by code (the analytics worker), so
 * these are matched on its fixed wording. No match, no button; nothing is ever done by tapping, it
 * only opens the assistant with a question or the right page.
 */
export function insightAction(module: InsightModule, text: string): InsightAction | null {
  switch (module) {
    case "finance":
      if (/over budget/i.test(text)) return { label: "See budgets", href: ask("finance", "Which budgets am I over?") };
      if (/negative cash flow|exceeds income/i.test(text)) return { label: "Why is it changing?", href: ask("finance", "Why is my spending changing?") };
      if (/savings rate/i.test(text)) return { label: "Savings details", href: ask("finance", "What is my savings rate?") };
      if (/recurring|subscription/i.test(text)) return { label: "Open finance", href: "/finance" };
      return null;
    case "health":
      if (/no workouts/i.test(text)) return { label: "Log a workout", href: ask("health", "Log a workout") };
      if (/sleep/i.test(text)) return { label: "Sleep trend", href: ask("health", "How is my sleep trending?") };
      if (/steps|workouts/i.test(text)) return { label: "This week", href: ask("health", "How many workouts did I do this week?") };
      return null;
    case "habits":
      return /at risk|missed/i.test(text) ? { label: "Open habits", href: "/habits" } : null;
    case "goals":
      return /overdue|due soon/i.test(text) ? { label: "Review goals", href: "/goals" } : null;
    case "performance":
      return { label: "Blockers", href: ask("performance", "What were my blockers?") };
  }
}
