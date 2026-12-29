import { useMemo } from "react";

import type { Lead } from "@/components/layout/plate-screen";
import { useEvents } from "@/features/events/hooks/queries";
import { useBudgets, useTransactions } from "@/features/finance/hooks/queries";
import { useGoals } from "@/features/goals/hooks/queries";
import { useHabits, useTodayCheckIns } from "@/features/habits/hooks/queries";
import { isDueOn } from "@/features/habits/utils/due";
import { useHealth } from "@/features/health/hooks/queries";
import { useLearningItems } from "@/features/learning/hooks/queries";
import { usePerformance } from "@/features/performance/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { formatClock } from "@/features/events/lib/event-utils";
import type { AreaId } from "../constants/areas";

// The one number of each area: big on its own page, small in the menu.

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
const shortDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function useEmail() {
  return useCurrentEmail() ?? undefined;
}

/** Whole money, without decimals: a headline, not a receipt. */
export function useMoney() {
  const currency = usePrefs((p) => p.currency).data ?? "INR";
  return (amount: number) =>
    new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function useInContext<T extends { context?: string | null }>(items: T[]): T[] {
  const context = usePrefs((p) => p.activeContext).data ?? "all";
  return useMemo(() => (context === "all" ? items : items.filter((i) => (i.context ?? "personal") === context)), [items, context]);
}

export function useFinanceLead(): Lead {
  const userEmail = useEmail();
  const money = useMoney();
  const { budgets } = useBudgets({ userEmail });
  const { transactions } = useTransactions({ userEmail, all: true });

  const now = new Date();
  const month = dayKey(now).slice(0, 7);
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const spent = new Map<string, number>();
  let total = 0;
  for (const t of transactions) {
    if (t.type !== "expense" || dayKey(new Date(t.transactionDate)).slice(0, 7) !== month) continue;
    spent.set(t.category, (spent.get(t.category) ?? 0) + t.amount);
    total += t.amount;
  }
  const current = budgets.filter((b) => b.month === month);
  if (!current.length) return { value: money(total), label: "spent this month" };

  const limit = current.reduce((n, b) => n + b.limit, 0);
  const used = current.reduce((n, b) => n + (spent.get(b.category) ?? 0), 0);
  const over = current.find((b) => (spent.get(b.category) ?? 0) > b.limit);
  return {
    value: money(Math.abs(limit - used)),
    label: used > limit ? "over your budgets" : "left to spend",
    note: over ? `${over.category} is over its limit` : daysLeft ? `${daysLeft} ${plural(daysLeft, "day")} to go` : "Last day of the month",
    progress: limit ? used / limit : 0,
    over: used > limit,
  };
}

export function useHabitsLead(): Lead {
  const { habits: all } = useHabits(useEmail());
  const habits = useInContext(all);
  const { checkInIds } = useTodayCheckIns();
  const due = habits.filter((h) => !h.isArchived && isDueOn(h, new Date()));
  const done = due.filter((h) => checkInIds.has(h.id)).length;
  const best = [...habits].filter((h) => !h.isArchived).sort((a, b) => b.streak - a.streak)[0];
  return {
    value: `${done} of ${due.length}`,
    label: "done today",
    note: best?.streak ? `${best.streak} ${plural(best.streak, "day")} of ${best.name}` : undefined,
    progress: due.length ? done / due.length : undefined,
  };
}

export function useGoalsLead(): Lead {
  const { goals: all } = useGoals({ userEmail: useEmail() });
  const goals = useInContext(all);
  const active = goals.filter((g) => g.status === "active");
  const top = [...active].sort((a, b) => b.progress - a.progress)[0];
  if (!top) return { value: "0", label: "goals in progress" };
  const next = active
    .filter((g) => g.dueDate && new Date(g.dueDate).getTime() >= Date.now() - DAY)
    .sort((a, b) => new Date(a.dueDate as string).getTime() - new Date(b.dueDate as string).getTime())[0];
  return {
    value: `${Math.round(top.progress)}%`,
    label: `of the way to ${top.title}`,
    note: next?.dueDate ? `${next.id === top.id ? "Ends" : `${next.title} ends`} ${shortDate(new Date(next.dueDate).getTime())}` : undefined,
    progress: top.progress / 100,
  };
}

export function useLearningLead(): Lead {
  const items = useInContext(useLearningItems() ?? []);
  const hours = items.reduce((n, i) => n + (i.completedHours ?? 0) + (i.studyHours ?? 0) + ((i.watchedMins ?? 0) + (i.timeSpentMins ?? 0)) / 60, 0);
  const finished = items.filter((i) => ["completed", "passed", "mastered", "done", "attended", "solved", "read", "finished"].includes(i.status)).length;
  const exam = items.filter((i) => i.examDate && i.examDate > Date.now()).sort((a, b) => (a.examDate ?? 0) - (b.examDate ?? 0))[0];
  return {
    value: `${Math.round(hours * 10) / 10} h`,
    label: "studied so far",
    note: exam?.examDate ? `Exam on ${shortDate(exam.examDate)}` : items.length ? `${finished} of ${items.length} finished` : undefined,
    progress: items.length ? finished / items.length : undefined,
  };
}

export function usePerformanceLead(): Lead {
  const { reviews } = usePerformance({ userEmail: useEmail() });
  // The Work page opens on the weekly reviews, so the menu shows the same score.
  const weekly = reviews.filter((r) => r.period === "weekly");
  const [last, before] = weekly.length ? weekly : reviews.filter((r) => r.period === reviews[0]?.period);
  if (!last) return { value: "0", label: "reviews so far" };
  const change = before ? Math.round(last.overallScore - before.overallScore) : 0;
  const span = { daily: "day", weekly: "week", monthly: "month" }[last.period];
  return {
    value: String(Math.round(last.overallScore)),
    label: `out of 100, your last ${span}`,
    note: before ? (change === 0 ? `The same as the ${span} before` : `${Math.abs(change)} ${change > 0 ? "more" : "less"} than the ${span} before`) : undefined,
    progress: last.overallScore / 100,
  };
}

export function useHealthLead(): Lead {
  const { entries, workouts, medicines, medicineLogs } = useHealth({ userEmail: useEmail() });
  const sleep = entries.filter((e) => e.type === "sleep" && Date.now() - e.createdAt < 2 * DAY).sort((a, b) => b.createdAt - a.createdAt)[0];
  const today = dayKey(new Date());
  const taken = new Set(medicineLogs.filter((l) => dayKey(new Date(l.takenAt)) === today).map((l) => l.medicineId)).size;
  const pills = medicines.length ? `${taken} of ${medicines.length} ${plural(medicines.length, "medicine")} taken` : undefined;
  if (sleep) {
    const minutes = Math.round(sleep.value * 60);
    return { value: `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} m` : ""}`, label: "of sleep last night", note: pills, progress: sleep.value / 8 };
  }
  if (medicines.length) return { value: `${taken} of ${medicines.length}`, label: "medicines taken today", progress: taken / medicines.length };
  const week = workouts.filter((w) => Date.now() - w.createdAt < 7 * DAY).length;
  return { value: String(week), label: `${plural(week, "workout")} in 7 days` };
}

export function useEventsLead(): Lead {
  const { events } = useEvents({ userEmail: useEmail() });
  const today = dayKey(new Date());
  const day = (iso: string) => dayKey(new Date(iso));
  const coming = events
    .filter((e) => day(e.startDate) >= today)
    .sort((a, b) => (day(a.startDate) + (a.startTime ?? "")).localeCompare(day(b.startDate) + (b.startTime ?? "")));
  const next = coming[0];
  if (!next) return { value: "0", label: "events coming up" };
  const isToday = day(next.startDate) === today;
  const soon = coming.filter((e) => new Date(e.startDate).getTime() < Date.now() + 7 * DAY).length - 1;
  return {
    value: isToday ? (next.startTime ? formatClock(next.startTime).replace(":00", "") : "Today") : shortDate(new Date(next.startDate).getTime()),
    label: next.title,
    note: soon > 0 ? `${soon} more this week` : undefined,
  };
}

/** Every area's number, for the menu. */
export function useAreaLeads(): Partial<Record<AreaId, Lead>> {
  return {
    finance: useFinanceLead(),
    health: useHealthLead(),
    habits: useHabitsLead(),
    goals: useGoalsLead(),
    learning: useLearningLead(),
    performance: usePerformanceLead(),
    events: useEventsLead(),
  };
}
