// Finance risk: a handful of plain checks over what the app already knows (the outlook, this month's
// budgets, savings goals). Pure code, no model and no app imports, so it is cheap to test. Each check
// returns a level and a one line reason; the overall level is the worst of them. It is guidance
// drawn from the user's own records, never advice about investments.
import type { Outlook } from "./forecast";
import { formatMoney } from "./money";

export type RiskLevel = "low" | "medium" | "high";

export interface RiskCheck {
  id: "cash" | "burden" | "cushion" | "budgets" | "savings";
  title: string;
  level: RiskLevel;
  /** Headline figure, ready to show */
  value: string;
  detail: string;
}

export interface RiskBudget {
  category: string;
  limit: number;
  spent: number;
}

export interface RiskInput {
  outlook: Outlook;
  /** Whether the user has saved a bank balance; without one the cash check cannot be made */
  balanceKnown: boolean;
  /** Budgets for the current month with what has been spent against them */
  budgets: RiskBudget[];
  /** Saved so far and the target, per active savings goal */
  savings: { title: string; targetAmount: number; currentAmount: number; deadline?: string }[];
  /** YYYY-MM-DD */
  today: string;
  currency?: string;
}

export interface RiskReport {
  level: RiskLevel;
  /** 0 (safe) to 100 (most at risk) */
  score: number;
  checks: RiskCheck[];
}

const RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };
const worst = (levels: RiskLevel[]): RiskLevel => levels.reduce<RiskLevel>((a, b) => (RANK[b] > RANK[a] ? b : a), "low");
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function assessRisk(input: RiskInput): RiskReport {
  const { outlook, budgets, savings, today } = input;
  const money = (n: number) => formatMoney(n, input.currency ?? "INR");
  const checks: RiskCheck[] = [];

  // 1. Cash: will the balance run out before the forecast ends?
  if (input.balanceKnown) {
    const s = outlook.firstShortfall;
    if (s) {
      checks.push({
        id: "cash",
        title: "Cash shortfall",
        level: "high",
        value: `Short by ${money(s.shortBy)}`,
        detail: `Your balance may run out on ${s.date}, when ${s.cause} (${money(s.causeAmount)}) falls due.`,
      });
    } else {
      const low = outlook.lowestBalance;
      checks.push({
        id: "cash",
        title: "Cash shortfall",
        level: "low",
        value: low ? `Lowest ${money(low.balance)}` : "No shortfall",
        detail: "Your balance stays above zero for the whole forecast.",
      });
    }
  }

  // 2. Burden: how much of the income is already spoken for each month.
  const income = outlook.income.monthly;
  const fixed = outlook.debt.monthlyCommitments;
  if (income > 0) {
    const ratio = fixed / income;
    checks.push({
      id: "burden",
      title: "Fixed payments vs income",
      level: ratio >= 0.5 ? "high" : ratio >= 0.35 ? "medium" : "low",
      value: pct(ratio),
      detail: `${money(fixed)} of ${money(income)} a month goes on fixed payments. Under 35% is comfortable; over 50% leaves little room.`,
    });
  }

  // 3. Cushion: months of income left after fixed payments and everyday spending.
  const next = outlook.months[1] ?? outlook.months[0];
  if (next && next.income > 0) {
    const kept = next.net / next.income;
    checks.push({
      id: "cushion",
      title: "Monthly cushion",
      level: next.net < 0 ? "high" : kept < 0.1 ? "medium" : "low",
      value: next.net < 0 ? `${money(Math.abs(next.net))} over` : `${money(next.net)} left`,
      detail: next.net < 0 ? "Next month's payments and everyday spending are expected to exceed your income." : `About ${pct(kept)} of next month's income is expected to be left over.`,
    });
  }

  // 4. Budgets: categories over, or close to, their limit.
  const limited = budgets.filter((b) => b.limit > 0);
  if (limited.length > 0) {
    const over = limited.filter((b) => b.spent > b.limit);
    const near = limited.filter((b) => b.spent <= b.limit && b.spent >= b.limit * 0.85);
    const level: RiskLevel = over.length >= 2 || (over.length === 1 && limited.length === 1) ? "high" : over.length === 1 || near.length >= 2 ? "medium" : "low";
    checks.push({
      id: "budgets",
      title: "Budgets this month",
      level,
      value: over.length > 0 ? `${over.length} over` : near.length > 0 ? `${near.length} close` : "On track",
      detail: over.length > 0 ? `Over the limit: ${over.map((b) => b.category).join(", ")}.` : near.length > 0 ? `Close to the limit: ${near.map((b) => b.category).join(", ")}.` : "Every budget is within its limit.",
    });
  }

  // 5. Savings: goals whose deadline has passed unfinished, or is under 30 days away and under half funded.
  const open = savings.filter((g) => g.targetAmount > 0 && g.currentAmount < g.targetAmount && g.deadline);
  if (open.length > 0) {
    const soon = new Date(`${today}T00:00:00Z`).getTime() + 30 * 86400000;
    const missed = open.filter((g) => (g.deadline as string).slice(0, 10) < today);
    const tight = open.filter((g) => {
      const d = (g.deadline as string).slice(0, 10);
      return d >= today && new Date(`${d}T00:00:00Z`).getTime() <= soon && g.currentAmount < g.targetAmount / 2;
    });
    checks.push({
      id: "savings",
      title: "Savings goals",
      level: missed.length > 0 ? "high" : tight.length > 0 ? "medium" : "low",
      value: missed.length > 0 ? `${missed.length} missed` : tight.length > 0 ? `${tight.length} behind` : "On track",
      detail: missed.length > 0 ? `Deadline passed: ${missed.map((g) => g.title).join(", ")}.` : tight.length > 0 ? `Due within 30 days and under half saved: ${tight.map((g) => g.title).join(", ")}.` : "Goals with a deadline are on pace.",
    });
  }

  const level = worst(checks.map((c) => c.level));
  const score = checks.length === 0 ? 0 : Math.round((checks.reduce((s, c) => s + RANK[c.level], 0) / (checks.length * 2)) * 100);
  return { level, score, checks };
}
