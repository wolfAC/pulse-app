import { buildOutlook, forecastLoan } from "@/features/finance/utils/forecast";
import { daysUntil, dueLabel, todayLocal } from "@/features/finance/utils/recurrence";
import { formatMoney } from "@/features/finance/utils/money";
import { loansRepo } from "@/repositories/loansRepo";
import { notificationsRepo } from "@/repositories/notificationsRepo";
import { prefsRepo } from "@/repositories/prefsRepo";
import { recurringRepo } from "@/repositories/recurringRepo";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { BrowserNotifications } from "./browser-notifications";

/**
 * Tells the user about recurring payments (EMIs, rent, subscriptions) that have come due. It only
 * reminds: nothing is recorded until the user posts it in Finance > Commitments. It also warns when a
 * known bank balance can't cover a payment due within a week. The notification
 * repo keeps one per payment per day, so reopening the app doesn't repeat it.
 */
export function notifyDuePayments(userEmail: string, now: Date = new Date()): Promise<number> {
  // The app can ask twice at once (startup runs effects twice in dev); the repo's own "one a day" check
  // can't see a notification that is still being written, so overlapping asks share one run.
  const running = inFlight.get(userEmail);
  if (running) return running;
  const run = check(userEmail, now).finally(() => inFlight.delete(userEmail));
  inFlight.set(userEmail, run);
  return run;
}

const inFlight = new Map<string, Promise<number>>();

async function check(userEmail: string, now: Date): Promise<number> {
  const today = todayLocal(now);
  const due = await recurringRepo.listDue(userEmail, today);
  const { currency, cashBalance } = await prefsRepo.getPrefs();
  await warnAboutShortfall(userEmail, today, currency, cashBalance);
  if (due.length === 0) return 0;

  for (const item of due) {
    const title = `Payment due: ${item.title}`;
    const message = `${formatMoney(item.amount, currency)} · ${dueLabel(item.nextDueDate, today)}. Open Finance > Commitments to record or skip it.`;
    const { created } = await notificationsRepo.createNotificationIfNew({
      userEmail,
      title,
      message,
      type: "reminder",
      category: "finance",
      priority: item.nextDueDate < today ? "high" : "medium",
      read: false,
      sourceId: `recurring:${item.id}:${item.nextDueDate}`,
      actionUrl: "/finance",
    });
    if (created) BrowserNotifications.send(title, { body: message, icon: "/favicon.ico" });
  }
  return due.length;
}

/**
 * When a bank balance is known and a payment in the next 7 days can't be covered, says so once (the
 * notification repo keeps one per day per date). With no balance nothing is claimed.
 */
async function warnAboutShortfall(userEmail: string, today: string, currency: string, cashBalance: { amount: number; asOf: string } | null): Promise<void> {
  if (!cashBalance) return;
  const [recurring, loans, paid, transactions] = await Promise.all([
    recurringRepo.list(userEmail),
    loansRepo.list(userEmail),
    loansRepo.paidByLoan(userEmail),
    transactionsRepo.getPaginated({ userEmail, all: true }),
  ]);
  const outlook = buildOutlook({
    today,
    horizonMonths: 1,
    startingBalance: cashBalance.amount,
    balanceAsOf: cashBalance.asOf,
    recurring,
    loans: loans.map((l) => forecastLoan(l, paid[l.id] ?? { count: 0, amount: 0 })),
    transactions,
    currency,
  });
  const gap = outlook.firstShortfall;
  if (!gap || daysUntil(gap.date, today) > 7) return;

  const title = `Balance may fall short on ${gap.date}`;
  const message =
    gap.causeAmount > 0
      ? `${gap.cause} (${formatMoney(gap.causeAmount, currency)}) is due and your balance may not cover it: short by ${formatMoney(gap.shortBy, currency)}.`
      : `Everyday spending may take your balance below zero: short by ${formatMoney(gap.shortBy, currency)}.`;
  const { created } = await notificationsRepo.createNotificationIfNew({
    userEmail,
    title,
    message,
    type: "warning",
    category: "finance",
    priority: "high",
    read: false,
    sourceId: `shortfall:${gap.date}`,
    actionUrl: "/finance",
  });
  if (created) BrowserNotifications.send(title, { body: message, icon: "/favicon.ico" });
}
