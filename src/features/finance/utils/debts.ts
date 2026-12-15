// Money owed between the user and other people: what is settled, what is left, a friend's share of a
// split expense, and the "net" views that leave out money that was only passed along (a friend paying
// their share of the rent is not income; your share of the rent is not the whole rent). Pure code, no
// imports (Cypress loads this file directly). Amounts are rounded to the paisa.

export type DebtDirection = "owed_to_me" | "i_owe";

export interface DebtShape {
  id: string;
  person: string;
  direction: DebtDirection;
  amount: number;
  writtenOff?: boolean;
  deleted?: boolean;
  /** The expense this is a share of (a split) */
  expenseId?: string;
  /** The payment that handed over or brought in the principal */
  originTxId?: string;
  reason?: string;
  /** YYYY-MM-DD */
  date?: string;
}

export interface DebtTx {
  id: string;
  type: string;
  amount: number;
  category?: string;
  counterParty?: string;
  note?: string;
  /** ISO timestamp or YYYY-MM-DD */
  transactionDate: string;
  debtId?: string;
  loanId?: string;
  deleted?: boolean;
}

const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "shri", "smt", "sri", "mx"]);

/** A name reduced for matching: lower case, no titles, single spaces. */
export function normalizePerson(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !TITLES.has(w))
    .join(" ");
}

export function debtKeyOf(person: string, direction: DebtDirection, amount: number, date: string, expenseId?: string): string {
  return `${normalizePerson(person)}|${direction}|${amount}|${date}|${expenseId ?? ""}`;
}

export type DebtStatus = "open" | "partly" | "settled" | "written_off";

export interface DebtState {
  settled: number;
  remaining: number;
  /** 0 to 100 */
  percent: number;
  status: DebtStatus;
}

export function debtState(debt: Pick<DebtShape, "amount" | "writtenOff">, settled: number): DebtState {
  const s = Math.max(0, round2(settled));
  const remaining = Math.max(0, round2(debt.amount - s));
  const status: DebtStatus = debt.writtenOff ? "written_off" : remaining <= 0 ? "settled" : s > 0 ? "partly" : "open";
  return { settled: s, remaining, percent: debt.amount > 0 ? Math.min(100, Math.round((s / debt.amount) * 100)) : 0, status };
}

/** What each debt has had paid against it: income for money owed to the user, expenses for money the user owes. */
export function settledAmounts(debts: DebtShape[], txs: DebtTx[]): Record<string, number> {
  const byId = new Map(debts.map((d) => [d.id, d]));
  const out: Record<string, number> = {};
  for (const t of txs) {
    if (t.deleted || !t.debtId) continue;
    const d = byId.get(t.debtId);
    if (!d) continue;
    const right = d.direction === "owed_to_me" ? t.type === "income" : t.type === "expense";
    if (!right) continue;
    out[d.id] = round2((out[d.id] ?? 0) + t.amount);
  }
  return out;
}

export interface PersonTotal {
  person: string;
  remaining: number;
}

export interface DebtSummary {
  owedToMe: { total: number; people: PersonTotal[] };
  iOwe: { total: number; people: PersonTotal[] };
}

/** What is still open in each direction, grouped by person, biggest first. Settled and written-off debts are left out. */
export function summarizeDebts(debts: DebtShape[], txs: DebtTx[]): DebtSummary {
  const settled = settledAmounts(debts, txs);
  const group = (direction: DebtDirection) => {
    const byPerson = new Map<string, PersonTotal>();
    for (const d of debts) {
      if (d.deleted || d.direction !== direction) continue;
      const st = debtState(d, settled[d.id] ?? 0);
      if (st.status === "settled" || st.status === "written_off") continue;
      const key = normalizePerson(d.person);
      const cur = byPerson.get(key);
      byPerson.set(key, { person: cur?.person ?? d.person, remaining: round2((cur?.remaining ?? 0) + st.remaining) });
    }
    const people = [...byPerson.values()].sort((a, b) => b.remaining - a.remaining);
    return { total: round2(people.reduce((s, p) => s + p.remaining, 0)), people };
  };
  return { owedToMe: group("owed_to_me"), iOwe: group("i_owe") };
}

/** What the user still owes each person, for the forecast: open debts only, one line per person, biggest first. */
export function owedByMeList(debts: DebtShape[], settled: Record<string, number>): PersonTotal[] {
  const byPerson = new Map<string, PersonTotal>();
  for (const d of debts) {
    if (d.deleted || d.direction !== "i_owe") continue;
    const st = debtState(d, settled[d.id] ?? 0);
    if (st.status === "settled" || st.status === "written_off") continue;
    const key = normalizePerson(d.person);
    const cur = byPerson.get(key);
    byPerson.set(key, { person: cur?.person ?? d.person, remaining: round2((cur?.remaining ?? 0) + st.remaining) });
  }
  return [...byPerson.values()].sort((a, b) => b.remaining - a.remaining);
}

// ─── Splitting an expense ─────────────────────────────────────────────────────────────

export interface Share {
  person: string;
  amount: number;
}

/** An even split between the user and the people named: everyone pays the same, any odd paisa stays with the user. */
export function equalShares(total: number, people: string[]): { shares: Share[]; yourShare: number } {
  const n = people.length + 1;
  const each = Math.floor((total / n) * 100) / 100;
  const shares = people.map((person) => ({ person, amount: round2(each) }));
  return { shares, yourShare: round2(total - each * people.length) };
}

/** Checks the shares others owe: named, above zero, and not more than the expense. */
export function validateShares(total: number, shares: Share[]): { ok: true; yourShare: number } | { ok: false; error: string } {
  if (shares.length === 0) return { ok: false, error: "Add at least one person." };
  if (shares.some((s) => !s.person.trim())) return { ok: false, error: "Every share needs a name." };
  if (shares.some((s) => !(s.amount > 0))) return { ok: false, error: "Every share must be above zero." };
  const sum = round2(shares.reduce((s, x) => s + x.amount, 0));
  if (sum > total) return { ok: false, error: "The shares add up to more than the expense." };
  return { ok: true, yourShare: round2(total - sum) };
}

// ─── Net views ────────────────────────────────────────────────────────────────────────

export interface SharedExpense {
  expenseId: string;
  title: string;
  amount: number;
  /** What the others owe on it */
  othersShare: number;
  /** Of that, what has been paid back */
  received: number;
  yourNet: number;
}

export interface NetViews {
  grossExpense: number;
  /** Others' shares of expenses the user paid */
  othersShare: number;
  /** Money lent out (the payment that handed it over) */
  lentOut: number;
  /** Spending after leaving those out */
  netSpending: number;
  grossIncome: number;
  /** Friends paying back what they owed */
  repaymentsReceived: number;
  /** Money borrowed (the payment that brought it in) */
  borrowedIn: number;
  netIncome: number;
  shared: SharedExpense[];
}

/**
 * The picture after money that was only passed along is left out. Give it the transactions of the
 * period you want (a month), all the debts, and every transaction so that a repayment made in another
 * month still counts as received. Bank totals are not changed: these are extra, named figures.
 */
export function netViews(txs: DebtTx[], debts: DebtShape[], allTxs: DebtTx[] = txs): NetViews {
  const live = debts.filter((d) => !d.deleted);
  const settled = settledAmounts(live, allTxs);
  const sharesByExpense = new Map<string, DebtShape[]>();
  for (const d of live) {
    if (d.direction !== "owed_to_me" || !d.expenseId || d.writtenOff) continue;
    sharesByExpense.set(d.expenseId, [...(sharesByExpense.get(d.expenseId) ?? []), d]);
  }
  const lentOrigins = new Set(live.filter((d) => d.direction === "owed_to_me" && d.originTxId).map((d) => d.originTxId as string));
  const borrowedOrigins = new Set(live.filter((d) => d.direction === "i_owe" && d.originTxId).map((d) => d.originTxId as string));
  const owedIds = new Set(live.filter((d) => d.direction === "owed_to_me").map((d) => d.id));

  let grossExpense = 0, othersShare = 0, lentOut = 0, grossIncome = 0, repaymentsReceived = 0, borrowedIn = 0;
  const shared: SharedExpense[] = [];

  for (const t of txs) {
    if (t.deleted) continue;
    if (t.type === "expense") {
      grossExpense += t.amount;
      const shares = sharesByExpense.get(t.id);
      if (shares) {
        const owedOnIt = Math.min(t.amount, round2(shares.reduce((s, d) => s + d.amount, 0)));
        othersShare += owedOnIt;
        shared.push({
          expenseId: t.id,
          title: t.counterParty || t.note || t.category || "Expense",
          amount: t.amount,
          othersShare: owedOnIt,
          received: round2(shares.reduce((s, d) => s + Math.min(d.amount, settled[d.id] ?? 0), 0)),
          yourNet: round2(t.amount - owedOnIt),
        });
      } else if (lentOrigins.has(t.id)) {
        lentOut += t.amount;
      }
    } else if (t.type === "income") {
      grossIncome += t.amount;
      if (t.debtId && owedIds.has(t.debtId)) repaymentsReceived += t.amount;
      else if (borrowedOrigins.has(t.id)) borrowedIn += t.amount;
    }
  }
  return {
    grossExpense: round2(grossExpense),
    othersShare: round2(othersShare),
    lentOut: round2(lentOut),
    netSpending: round2(grossExpense - othersShare - lentOut),
    grossIncome: round2(grossIncome),
    repaymentsReceived: round2(repaymentsReceived),
    borrowedIn: round2(borrowedIn),
    netIncome: round2(grossIncome - repaymentsReceived - borrowedIn),
    shared,
  };
}

// ─── Finding payments to link ────────────────────────────────────────────────────────

export interface DebtCandidate<T extends DebtTx = DebtTx> {
  tx: T;
  score: number;
  reasons: string[];
}

/** The distinctive words of a person's name (three letters or more, no titles). */
export function personWords(person: string): string[] {
  return [...new Set(normalizePerson(person).split(" ").filter((w) => w.length >= 3))];
}

/**
 * Saved payments that look like they belong to this person. `want` is "income" when looking for money
 * they paid the user (a repayment, or money they lent) and "expense" for money the user paid them.
 */
export function debtCandidates<T extends DebtTx>(person: string, txs: T[], want: "income" | "expense", now: Date = new Date(), months = 12): DebtCandidate<T>[] {
  const since = new Date(now);
  since.setMonth(since.getMonth() - months);
  const words = personWords(person);
  if (words.length === 0) return [];
  const out: DebtCandidate<T>[] = [];
  for (const tx of txs) {
    if (tx.deleted || tx.type !== want || tx.debtId || tx.loanId) continue;
    if (new Date(tx.transactionDate) < since) continue;
    const text = `${tx.counterParty ?? ""} ${tx.note ?? ""}`.toLowerCase().replace(/[^a-z0-9]+/g, " ");
    const compact = text.replace(/ /g, "");
    const hits = words.filter((w) => text.includes(w) || compact.includes(w));
    if (hits.length === 0) continue;
    out.push({ tx, score: hits.length * 2, reasons: hits.map((w) => `matches "${w}"`) });
  }
  return out.sort((a, b) => b.score - a.score || b.tx.transactionDate.localeCompare(a.tx.transactionDate));
}
