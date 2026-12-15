// Looking ahead: what the next months of money in and out probably look like, when the balance may run
// short, how much is still owed and when it ends. Pure code (no model, no app imports apart from the
// sibling helpers) so it is cheap to test and can run in the analytics worker. Every result carries
// the assumptions it rests on, because a forecast is an estimate, never a promise.
import { formatMoney } from "./money";
import { loanProgress, shiftMonths, type LoanShape } from "./loan";
import { advanceDue, daysUntil, type Frequency } from "./recurrence";

export interface ForecastRecurring {
  id: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category?: string;
  frequency: Frequency;
  anchorDay?: number;
  /** YYYY-MM-DD */
  nextDueDate: string;
  endDate?: string;
  isActive: boolean;
  deleted?: boolean;
  loanId?: string;
}

/** What the forecast needs to know about a loan: how many instalments are left, or the exact ones. */
export interface ForecastLoan {
  id: string;
  title: string;
  /** Instalments still to pay */
  left: number;
  remainingAmount: number;
  closed: boolean;
  /** YYYY-MM-DD of the last instalment, when known */
  payoffDate?: string;
  /** For an irregular schedule: the instalments still to come */
  entries?: { date: string; amount: number }[];
}

export interface ForecastTx {
  type: string;
  amount: number;
  category?: string;
  /** ISO timestamp or YYYY-MM-DD */
  transactionDate: string;
  loanId?: string;
  recurringId?: string;
  debtId?: string;
  deleted?: boolean;
}

export interface OwedByMe {
  person: string;
  remaining: number;
}

export interface OutlookInput {
  /** YYYY-MM-DD */
  today: string;
  horizonMonths: number;
  /** Money in the bank on `balanceAsOf`, when known; without it no shortfall is ever claimed */
  startingBalance: number | null;
  /** The day that balance was true (YYYY-MM-DD). Payments recorded after it are applied before the forecast starts. */
  balanceAsOf?: string | null;
  recurring: ForecastRecurring[];
  loans: ForecastLoan[];
  /** Money the user owes people with no schedule (shown as open-ended) */
  owedByMe?: OwedByMe[];
  transactions: ForecastTx[];
  currency?: string;
}

export interface MoneyEvent {
  date: string;
  title: string;
  amount: number;
  kind: "income" | "payment";
  sourceId: string;
}

export interface MonthOutlook {
  /** YYYY-MM */
  month: string;
  income: number;
  committed: number;
  everyday: number;
  net: number;
  endBalance: number | null;
  /** Days of the forecast that fall in this month (the first month starts today) */
  days: number;
  /** (income - committed) / days, when there is income this month */
  leftPerDay: number | null;
}

export interface Shortfall {
  date: string;
  /** Balance after that day (below zero) */
  balanceAfter: number;
  shortBy: number;
  /** The payment that tipped it, or "everyday spending" */
  cause: string;
  causeAmount: number;
}

export interface DebtItem {
  title: string;
  remaining: number;
  endDate: string | null;
  /** Monthly equivalent of what is paid towards it */
  monthly: number;
}

export interface DebtOverview {
  /** Left to pay across loans, payments with an end date and money owed to people */
  totalLeft: number;
  /** Everything that goes out on a schedule each month, as a monthly figure */
  monthlyCommitments: number;
  /** When everything that has an end date is paid; null when there is no debt */
  debtFreeDate: string | null;
  /** Debts with no end date, so the date above is not the whole picture */
  openEnded: string[];
  items: DebtItem[];
}

export interface Outlook {
  months: MonthOutlook[];
  events: MoneyEvent[];
  firstShortfall: Shortfall | null;
  lowestBalance: { date: string; balance: number } | null;
  debt: DebtOverview;
  income: { monthly: number; source: "recurring" | "estimated" | "none"; day?: number };
  everydayPerDay: number | null;
  assumptions: string[];
  /** The last day covered */
  until: string;
}

const MAX_EVENTS_PER_ITEM = 400;
const pad = (n: number) => String(n).padStart(2, "0");
const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const dayOf = (iso: string) => iso.slice(0, 10);
const monthOf = (day: string) => day.slice(0, 7);

/** Last day of the month containing `day`. */
function daysInMonth(day: string): number {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** What a payment amounts to in a typical month. */
export function monthlyEquivalent(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case "daily":
      return round2((amount * 365) / 12);
    case "weekly":
      return round2((amount * 52) / 12);
    case "biweekly":
      return round2((amount * 26) / 12);
    case "monthly":
      return round2(amount);
    case "yearly":
      return round2(amount / 12);
  }
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface InferredIncome {
  /** A typical month's income */
  amount: number;
  /** The day of the month it usually arrives */
  day: number;
  /** How many months it was based on */
  months: number;
  basis: "salary" | "income";
}

/**
 * Guesses regular income from the last few months, for someone who has not set up a recurring income.
 * Needs at least two months whose totals are within 25% of the middle one. Money other people paid back
 * (linked to a debt) is not income.
 */
export function inferIncome(txs: ForecastTx[], today: string): InferredIncome | null {
  const since = shiftMonths(today, -4);
  const income = txs.filter((t) => !t.deleted && t.type === "income" && !t.debtId && dayOf(t.transactionDate) >= since && dayOf(t.transactionDate) <= today);
  const attempt = (rows: ForecastTx[], basis: InferredIncome["basis"]): InferredIncome | null => {
    const byMonth = new Map<string, ForecastTx[]>();
    for (const t of rows) {
      const k = monthOf(dayOf(t.transactionDate));
      byMonth.set(k, [...(byMonth.get(k) ?? []), t]);
    }
    const totals = [...byMonth.entries()].map(([month, list]) => ({ month, total: list.reduce((s, t) => s + t.amount, 0), list }));
    if (totals.length < 2) return null;
    const mid = median(totals.map((t) => t.total));
    const close = totals.filter((t) => Math.abs(t.total - mid) <= mid * 0.25);
    if (close.length < 2) return null;
    const days = close.map((t) => Number(dayOf([...t.list].sort((a, b) => b.amount - a.amount)[0].transactionDate).slice(8)));
    return { amount: round2(median(close.map((t) => t.total))), day: Math.round(median(days)), months: close.length, basis };
  };
  const salary = attempt(income.filter((t) => t.category === "Salary"), "salary");
  return salary ?? attempt(income, "income");
}

/**
 * What a typical day of everyday spending costs: expenses that are not fixed commitments and not
 * money handed to a person for a debt, over the last 90 days (or since the first record). Null when
 * there is less than two weeks of history, because a guess from that would mislead.
 */
export function everydayPerDay(txs: ForecastTx[], today: string, windowDays = 90): { perDay: number; days: number } | null {
  const live = txs.filter((t) => !t.deleted);
  if (live.length === 0) return null;
  const first = live.map((t) => dayOf(t.transactionDate)).sort()[0];
  const windowStart = shiftDays(today, -windowDays);
  const start = first > windowStart ? first : windowStart;
  const days = daysUntil(today, start) + 1;
  if (days < 14) return null;
  const spend = live
    .filter((t) => t.type === "expense" && !t.debtId && !t.loanId && !t.recurringId && t.category !== "EMI & Loans" && dayOf(t.transactionDate) >= start && dayOf(t.transactionDate) <= today)
    .reduce((s, t) => s + t.amount, 0);
  return { perDay: round2(spend / days), days };
}

function shiftDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Every payment and income that falls due between `today` and `until`, in date order. Overdue ones count as due today. */
export function expandEvents(recurring: ForecastRecurring[], loans: ForecastLoan[], today: string, until: string): { events: MoneyEvent[]; openEnded: string[] } {
  const loanById = new Map(loans.map((l) => [l.id, l]));
  const events: MoneyEvent[] = [];
  const openEnded: string[] = [];

  for (const item of recurring) {
    if (!item.isActive || item.deleted) continue;
    const kind = item.type === "income" ? "income" : "payment";
    const loan = item.loanId ? loanById.get(item.loanId) : undefined;
    if (loan?.closed) continue;

    if (loan?.entries?.length) {
      // An irregular schedule lists each instalment's own date and amount.
      for (const e of loan.entries) {
        if (e.date < item.nextDueDate) continue;
        if (e.date > until) break;
        events.push({ date: e.date < today ? today : e.date, title: item.title, amount: e.amount, kind, sourceId: item.id });
      }
      continue;
    }

    const cap = loan ? loan.left : Infinity;
    let due = item.nextDueDate;
    let count = 0;
    while (due <= until && (!item.endDate || due <= item.endDate) && count < cap && count < MAX_EVENTS_PER_ITEM) {
      events.push({ date: due < today ? today : due, title: item.title, amount: item.amount, kind, sourceId: item.id });
      count++;
      due = advanceDue(due, item.frequency, item.anchorDay);
    }
    // Still going at the end of the forecast with nothing to stop it: its end is unknown.
    const goesOn = !item.endDate && !loan && due > until && kind === "payment" && item.category === "EMI & Loans";
    if (goesOn) openEnded.push(item.title);
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
  return { events, openEnded };
}

function monthKeys(today: string, until: string): string[] {
  const out: string[] = [];
  let d = `${monthOf(today)}-01`;
  while (monthOf(d) <= monthOf(until)) {
    out.push(monthOf(d));
    d = shiftMonths(d, 1, 1);
  }
  return out;
}

/**
 * Builds the outlook: recurring income and payments, estimated everyday spending, a day-by-day balance
 * when the balance is known, and the debt overview.
 */
export function buildOutlook(input: OutlookInput): Outlook {
  const { today, horizonMonths, recurring, loans, transactions } = input;
  const currency = input.currency ?? "INR";
  const money = (n: number) => formatMoney(n, currency);
  const until = shiftMonths(today, horizonMonths);
  const adjusted = adjustBalance(input.startingBalance, input.balanceAsOf ?? null, transactions, today);
  const startingBalance = adjusted.balance;

  const expanded = expandEvents(recurring, loans, today, until);
  const events = [...expanded.events];
  const assumptions: string[] = [];

  // Income: the user's recurring income if there is any, otherwise an estimate from the last months.
  const recurringIncome = recurring.filter((r) => r.isActive && !r.deleted && r.type === "income");
  let income: Outlook["income"] = { monthly: 0, source: "none" };
  if (recurringIncome.length > 0) {
    const monthly = round2(recurringIncome.reduce((s, r) => s + monthlyEquivalent(r.amount, r.frequency), 0));
    income = { monthly, source: "recurring", day: Number(recurringIncome[0].nextDueDate.slice(8)) };
    assumptions.push(`Income: ${money(monthly)} a month from your recurring income.`);
  } else {
    const inferred = inferIncome(transactions, today);
    if (inferred) {
      income = { monthly: inferred.amount, source: "estimated", day: inferred.day };
      for (const month of monthKeys(today, until)) {
        const day = `${month}-${pad(Math.min(inferred.day, daysInMonth(`${month}-01`)))}`;
        if (day >= today && day <= until) events.push({ date: day, title: "Estimated income", amount: inferred.amount, kind: "income", sourceId: "estimated-income" });
      }
      assumptions.push(`Income: about ${money(inferred.amount)} around the ${ordinal(inferred.day)}, estimated from your last ${inferred.months} months of ${inferred.basis === "salary" ? "salary" : "income"}.`);
    } else {
      assumptions.push("No income is included: add your salary as a recurring income to see it here.");
    }
  }

  const everyday = everydayPerDay(transactions, today);
  if (everyday) assumptions.push(`Everyday spending: about ${money(everyday.perDay)} a day, from your last ${everyday.days} days (not counting EMIs, loans and recurring payments).`);
  else assumptions.push("Everyday spending is left out: there is not enough history yet (two weeks needed).");
  assumptions.push("No new loans or one-off costs are included.");

  events.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));

  // Walk the days: income in, payments out, then a day's worth of everyday spending.
  const perDay = everyday?.perDay ?? 0;
  const months = new Map<string, MonthOutlook>(
    monthKeys(today, until).map((m) => [m, { month: m, income: 0, committed: 0, everyday: 0, net: 0, endBalance: null, days: 0, leftPerDay: null }]),
  );
  let balance = startingBalance;
  let firstShortfall: Shortfall | null = null;
  let lowest: { date: string; balance: number } | null = null;
  let cursor = 0;
  for (let day = today; day <= until; day = advanceDue(day, "daily")) {
    const m = months.get(monthOf(day));
    if (!m) continue;
    m.days += 1;
    let biggest: MoneyEvent | null = null;
    while (cursor < events.length && events[cursor].date === day) {
      const e = events[cursor++];
      if (e.kind === "income") {
        m.income += e.amount;
        if (balance !== null) balance += e.amount;
      } else {
        m.committed += e.amount;
        if (balance !== null) balance -= e.amount;
        if (!biggest || e.amount > biggest.amount) biggest = e;
      }
    }
    if (day > today && perDay > 0) {
      m.everyday += perDay;
      if (balance !== null) balance -= perDay;
    }
    if (balance !== null) {
      m.endBalance = round2(balance);
      if (!lowest || balance < lowest.balance) lowest = { date: day, balance: round2(balance) };
      if (!firstShortfall && balance < 0) {
        firstShortfall = {
          date: day,
          balanceAfter: round2(balance),
          shortBy: round2(-balance),
          cause: biggest ? biggest.title : "everyday spending",
          causeAmount: biggest ? biggest.amount : perDay,
        };
      }
    }
  }
  const monthList = [...months.values()].map((m) => {
    const income = round2(m.income);
    const committed = round2(m.committed);
    const eday = round2(m.everyday);
    return { ...m, income, committed, everyday: eday, net: round2(income - committed - eday), leftPerDay: income > 0 && m.days > 0 ? round2((income - committed) / m.days) : null };
  });

  if (startingBalance === null) assumptions.push("No bank balance is set, so no shortfall warnings are given.");
  else if (adjusted.applied > 0) assumptions.push(`Balance: ${money(input.startingBalance ?? 0)} on ${input.balanceAsOf}, adjusted for ${adjusted.applied} payment${adjusted.applied === 1 ? "" : "s"} recorded since (${money(startingBalance)} today).`);
  else if (input.balanceAsOf && input.balanceAsOf < today) assumptions.push(`Balance: ${money(startingBalance)} as of ${input.balanceAsOf}.`);

  return {
    months: monthList,
    events,
    firstShortfall,
    lowestBalance: lowest,
    debt: debtOverview(input, expanded.openEnded, expanded.events),
    income,
    everydayPerDay: everyday?.perDay ?? null,
    assumptions,
    until,
  };
}

/**
 * The balance as it should stand today: the balance on the day it was set, plus income and minus spending
 * recorded after that day. Without this, a balance typed last week would hide everything paid since.
 */
export function adjustBalance(balance: number | null, asOf: string | null, txs: ForecastTx[], today: string): { balance: number | null; applied: number } {
  if (balance === null) return { balance: null, applied: 0 };
  if (!asOf || asOf >= today) return { balance, applied: 0 };
  let sum = balance;
  let applied = 0;
  for (const t of txs) {
    if (t.deleted) continue;
    const day = dayOf(t.transactionDate);
    if (day <= asOf || day > today) continue;
    sum += t.type === "income" ? t.amount : -t.amount;
    applied++;
  }
  return { balance: round2(sum), applied };
}

/** What the forecast needs from a loan, worked out from the loan and the instalments recorded against it. */
export function forecastLoan(loan: LoanShape & { id: string; title: string }, paid: { count: number; amount: number }): ForecastLoan {
  const p = loanProgress(loan, paid);
  const entries = loan.customSchedule?.length ? loan.customSchedule.slice(Math.max(0, Math.floor(paid.count))) : undefined;
  return {
    id: loan.id,
    title: loan.title,
    left: p.remainingInstalments,
    remainingAmount: p.remainingAmount,
    closed: p.closed,
    payoffDate: p.payoffDate,
    entries,
  };
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/** Totals for everything the user still has to pay, and when it ends. */
function debtOverview(input: OutlookInput, openEnded: string[], payments: MoneyEvent[]): DebtOverview {
  const items: DebtItem[] = [];

  for (const loan of input.loans) {
    if (loan.closed) continue;
    const rec = input.recurring.find((r) => r.loanId === loan.id && r.isActive && !r.deleted);
    items.push({ title: loan.title, remaining: round2(loan.remainingAmount), endDate: loan.payoffDate ?? null, monthly: rec ? monthlyEquivalent(rec.amount, rec.frequency) : 0 });
  }

  // Payments set up in the EMI & Loans category without a loan behind them (a weekly loan from a person).
  for (const item of input.recurring) {
    if (!item.isActive || item.deleted || item.type !== "expense" || item.loanId || item.category !== "EMI & Loans") continue;
    const own = payments.filter((p) => p.sourceId === item.id);
    const finite = !!item.endDate;
    items.push({
      title: item.title,
      remaining: finite ? round2(own.reduce((s, p) => s + p.amount, 0)) : 0,
      endDate: finite ? item.endDate ?? null : null,
      monthly: monthlyEquivalent(item.amount, item.frequency),
    });
  }

  for (const owe of input.owedByMe ?? []) {
    if (owe.remaining > 0) items.push({ title: `Owed to ${owe.person}`, remaining: round2(owe.remaining), endDate: null, monthly: 0 });
  }

  const open = [...openEnded, ...(input.owedByMe ?? []).filter((o) => o.remaining > 0).map((o) => `Owed to ${o.person}`)];
  const ends = items.map((i) => i.endDate).filter((d): d is string => !!d).sort();
  const monthlyCommitments = round2(
    input.recurring
      .filter((r) => r.isActive && !r.deleted && r.type === "expense" && !(r.loanId && input.loans.find((l) => l.id === r.loanId)?.closed))
      .reduce((s, r) => s + monthlyEquivalent(r.amount, r.frequency), 0),
  );
  return {
    totalLeft: round2(items.reduce((s, i) => s + i.remaining, 0)),
    monthlyCommitments,
    debtFreeDate: ends.length ? ends[ends.length - 1] : null,
    openEnded: [...new Set(open)],
    items,
  };
}

/** The few figures the assistant is told about the outlook (kept small: it only needs the headline). */
export interface OutlookSummary {
  nextMonth?: { month: string; income: number; committed: number; everyday: number; net: number; leftPerDay: number | null };
  firstShortfall?: { date: string; shortBy: number; cause: string; causeAmount: number };
  totalLeft: number;
  monthlyCommitments: number;
  debtFreeDate: string | null;
  openEnded: string[];
  balanceKnown: boolean;
}

export function summarizeOutlook(o: Outlook, balanceKnown: boolean): OutlookSummary {
  const next = o.months[1];
  return {
    nextMonth: next ? { month: next.month, income: next.income, committed: next.committed, everyday: next.everyday, net: next.net, leftPerDay: next.leftPerDay } : undefined,
    firstShortfall: o.firstShortfall ? { date: o.firstShortfall.date, shortBy: o.firstShortfall.shortBy, cause: o.firstShortfall.cause, causeAmount: o.firstShortfall.causeAmount } : undefined,
    totalLeft: o.debt.totalLeft,
    monthlyCommitments: o.debt.monthlyCommitments,
    debtFreeDate: o.debt.debtFreeDate,
    openEnded: o.debt.openEnded,
    balanceKnown,
  };
}
