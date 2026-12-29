import type { Lead } from "@/components/layout/plate-screen";
import { useFinanceLead, useMoney } from "@/features/navigation/hooks/use-area-leads";
import { getLocalMonthKey } from "@/utils/date";
import { useRecurring, useTransactions } from "../hooks/queries";
import { isInvestment } from "../utils/investments";
import { dueItems, todayLocal } from "../utils/recurrence";
import { dayMonth, monthName } from "./finance-format";

const DAY = 86_400_000;

/** "on Friday" within a week, else "on 5 January". */
function when(date: string, today: string) {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / DAY);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return days < 7 ? `on ${new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}` : `on ${dayMonth(date)}`;
}

/** Each tab has its own number that matters. */
export function useTabLead(tab: string, month: string, userEmail: string): Lead {
  const money = useMoney();
  const budgetLead = useFinanceLead();
  const { transactions } = useTransactions({ userEmail, all: true });
  const { recurring } = useRecurring(userEmail);

  if (tab === "transactions") {
    const spentOn = (daysAgo: number) => {
      const d = new Date();
      d.setDate(d.getDate() - daysAgo);
      return transactions
        .filter((t) => t.type === "expense" && new Date(t.transactionDate).toDateString() === d.toDateString())
        .reduce((sum, t) => sum + t.amount, 0);
    };
    return { value: money(spentOn(0)), label: "spent today", note: `${money(spentOn(1))} yesterday` };
  }

  if (tab === "recurring") {
    const today = todayLocal();
    const due = dueItems(recurring, today);
    if (due.length > 0) {
      return { value: money(due.reduce((sum, d) => sum + d.amount, 0)), label: "due now", note: due.length === 1 ? due[0].title : `${due.length} payments` };
    }
    const [next, after] = recurring
      .filter((r) => r.isActive && r.type === "expense")
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
    if (!next) return { value: money(0), label: "nothing coming up" };
    return { value: money(next.amount), label: `due ${when(next.nextDueDate, today)}`, note: after ? `${after.title} is next, ${when(after.nextDueDate, today)}` : next.title };
  }

  if (tab === "analytics") {
    const net = transactions
      .filter((t) => getLocalMonthKey(new Date(t.transactionDate)) === month && !isInvestment(t))
      .reduce((sum, t) => sum + (t.type === "income" ? t.amount : -t.amount), 0);
    const current = month === getLocalMonthKey(new Date());
    return {
      value: money(Math.abs(net)),
      label: net < 0 ? "more out than in" : "more in than out",
      note: current ? `${monthName(month)} so far` : `${monthName(month)} ${month.slice(0, 4)}`,
      over: net < 0,
    };
  }

  return budgetLead;
}
