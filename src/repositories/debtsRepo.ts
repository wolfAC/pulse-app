import { typedDb } from "../db/dexie";
import type { Debt, DebtDirection, Transaction } from "../db/types";
import { generateId } from "../lib/utils";
import { debtCandidates, debtKeyOf, normalizePerson, settledAmounts, validateShares, type DebtCandidate, type Share } from "../features/finance/utils/debts";
import { LOAN_CATEGORY } from "../features/finance/utils/commitments";
import { transactionsRepo } from "./transactionsRepo";
import { dropFinanceCache } from "./recurringRepo";

export type NewDebt = {
  userEmail: string;
  person: string;
  direction: DebtDirection;
  amount: number;
  reason?: string;
  /** YYYY-MM-DD */
  date: string;
  dueDate?: string;
  /** The saved payment that handed over (lent) or brought in (borrowed) the money */
  originTxId?: string;
  context?: "work" | "personal";
};

export type DebtUpdate = Partial<Pick<Debt, "person" | "amount" | "reason" | "dueDate">>;

/** The ISO timestamp a transaction for a calendar day is stored with (same as the add form). */
const dayToIso = (day: string) => new Date(day).toISOString();

export const debtsRepo = {
  async getById(id: string): Promise<Debt | undefined> {
    const row = await typedDb.debts.get(id);
    return row && !row.deleted ? row : undefined;
  },

  async list(userEmail: string): Promise<Debt[]> {
    const rows = await typedDb.debts
      .where("userEmail")
      .equals(userEmail)
      .filter((d) => !d.deleted)
      .toArray();
    return rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  },

  /** What has been paid against each debt, counted from the saved (not deleted) transactions that carry its id. */
  async settledByDebt(userEmail: string): Promise<Record<string, number>> {
    const [debts, txs] = await Promise.all([
      this.list(userEmail),
      typedDb.transactions
        .where("userEmail")
        .equals(userEmail)
        .filter((t) => !t.deleted && !!t.debtId)
        .toArray(),
    ]);
    return settledAmounts(debts, txs);
  },

  async create(input: NewDebt): Promise<string> {
    if (!input.person.trim()) throw new Error("Who is it with?");
    if (!(input.amount > 0)) throw new Error("The amount must be above zero.");
    const id = generateId();
    await typedDb.transaction("rw", [typedDb.debts, typedDb.transactions], async () => {
      if (input.originTxId) {
        const origin = await typedDb.transactions.get(input.originTxId);
        const wanted = input.direction === "owed_to_me" ? "expense" : "income";
        if (!origin || origin.deleted || origin.type !== wanted) throw new Error(`That payment is not ${wanted === "expense" ? "money you paid out" : "money you received"}.`);
      }
      const now = Date.now();
      await typedDb.debts.add({
        id,
        userEmail: input.userEmail,
        person: input.person.trim(),
        normalizedPerson: normalizePerson(input.person),
        direction: input.direction,
        amount: input.amount,
        reason: input.reason?.trim() || undefined,
        date: input.date,
        dueDate: input.dueDate,
        originTxId: input.originTxId,
        debtKey: debtKeyOf(input.person, input.direction, input.amount, input.date),
        context: input.context,
        createdAt: now,
        updatedAt: now,
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      });
    });
    await dropFinanceCache(input.userEmail);
    return id;
  },

  async update(id: string, updates: DebtUpdate): Promise<boolean> {
    const row = await typedDb.debts.get(id);
    if (!row || row.deleted) return false;
    const next = { ...row, ...updates };
    await typedDb.debts.put({
      ...next,
      person: next.person.trim(),
      normalizedPerson: normalizePerson(next.person),
      debtKey: debtKeyOf(next.person, next.direction, next.amount, next.date, next.expenseId),
      updatedAt: Date.now(),
      syncVersion: (row.syncVersion ?? 0) + 1,
    });
    await dropFinanceCache(row.userEmail);
    return true;
  },

  /** Soft delete, so Drive sync can carry the removal. Payments already linked stay in your transactions. */
  async remove(id: string): Promise<void> {
    const row = await typedDb.debts.get(id);
    if (!row) return;
    await typedDb.debts.update(id, { deleted: true, deletedAt: Date.now(), updatedAt: Date.now(), syncVersion: (row.syncVersion ?? 0) + 1 });
    await dropFinanceCache(row.userEmail);
  },

  /** Marks what is left as never coming back (or undoes that). */
  async writeOff(id: string, off = true): Promise<void> {
    const row = await typedDb.debts.get(id);
    if (!row || row.deleted) return;
    await typedDb.debts.update(id, { writtenOff: off, updatedAt: Date.now(), syncVersion: (row.syncVersion ?? 0) + 1 });
    await dropFinanceCache(row.userEmail);
  },

  /** Records a payment against a debt as a real transaction: money in from a friend, or money out to someone you owe. */
  async recordPayment(debtId: string, input: { amount: number; date: string }): Promise<string> {
    if (!(input.amount > 0)) throw new Error("The amount must be above zero.");
    const debt = await typedDb.debts.get(debtId);
    if (!debt || debt.deleted) throw new Error("That debt no longer exists.");
    const id = await transactionsRepo.create({
      userEmail: debt.userEmail,
      type: debt.direction === "owed_to_me" ? "income" : "expense",
      amount: input.amount,
      category: debt.direction === "owed_to_me" ? "Reimbursement" : LOAN_CATEGORY,
      counterParty: debt.person,
      note: debt.direction === "owed_to_me" ? `Paid back${debt.reason ? `: ${debt.reason}` : ""}` : `Repayment${debt.reason ? `: ${debt.reason}` : ""}`,
      transactionDate: dayToIso(input.date),
      source: "manual",
      context: debt.context,
      debtId,
    });
    await dropFinanceCache(debt.userEmail);
    return id;
  },

  /** Saved payments that look like this person's, for settling the debt (`settlement`) or as the payment that started it (`origin`). */
  async linkCandidates(debtId: string, role: "settlement" | "origin"): Promise<DebtCandidate<Transaction>[]> {
    const debt = await typedDb.debts.get(debtId);
    if (!debt || debt.deleted) return [];
    // Money owed to me is settled by money coming in, and started by money going out; borrowing is the other way round.
    const incoming = (debt.direction === "owed_to_me") === (role === "settlement");
    const txs = await typedDb.transactions
      .where("userEmail")
      .equals(debt.userEmail)
      .filter((t) => !t.deleted && !t.debtId && !t.loanId)
      .toArray();
    return debtCandidates(debt.person, txs, incoming ? "income" : "expense");
  },

  /** Counts the chosen payments towards the debt. */
  async linkTransactions(debtId: string, txIds: string[]): Promise<{ linked: number; amount: number }> {
    let linked = 0;
    let amount = 0;
    let userEmail = "";
    await typedDb.transaction("rw", [typedDb.transactions, typedDb.debts], async () => {
      const debt = await typedDb.debts.get(debtId);
      if (!debt || debt.deleted) throw new Error("That debt no longer exists.");
      userEmail = debt.userEmail;
      const wanted = debt.direction === "owed_to_me" ? "income" : "expense";
      for (const id of txIds) {
        const tx = await typedDb.transactions.get(id);
        if (!tx || tx.deleted || tx.debtId || tx.loanId || tx.type !== wanted) continue;
        await typedDb.transactions.update(id, { debtId, updatedAt: Date.now(), syncStatus: "pending", syncVersion: (tx.syncVersion ?? 0) + 1 });
        linked += 1;
        amount += tx.amount;
      }
    });
    if (linked > 0) await dropFinanceCache(userEmail);
    return { linked, amount: Math.round((amount + Number.EPSILON) * 100) / 100 };
  },

  /** Sets (or with null clears) the payment that started the debt. */
  async setOrigin(debtId: string, txId: string | null): Promise<void> {
    const debt = await typedDb.debts.get(debtId);
    if (!debt || debt.deleted) throw new Error("That debt no longer exists.");
    if (txId) {
      const tx = await typedDb.transactions.get(txId);
      const wanted = debt.direction === "owed_to_me" ? "expense" : "income";
      if (!tx || tx.deleted || tx.type !== wanted) throw new Error("That payment does not fit.");
    }
    await typedDb.debts.update(debtId, { originTxId: txId ?? undefined, updatedAt: Date.now(), syncVersion: (debt.syncVersion ?? 0) + 1 });
    await dropFinanceCache(debt.userEmail);
  },

  /** What others already owe on an expense (so a second split can't go past the total). */
  async sharesFor(expenseId: string): Promise<Debt[]> {
    return typedDb.debts
      .where("expenseId")
      .equals(expenseId)
      .filter((d) => !d.deleted)
      .toArray();
  },

  /**
   * Records who owes what on an expense the user paid (the rent split with friends): one owed-to-me debt
   * per person, all or none. The shares, with anything already split off, can't add up to more than the expense.
   */
  async splitExpense(expenseId: string, shares: Share[]): Promise<string[]> {
    const ids: string[] = [];
    let userEmail = "";
    await typedDb.transaction("rw", [typedDb.debts, typedDb.transactions], async () => {
      const expense = await typedDb.transactions.get(expenseId);
      if (!expense || expense.deleted || expense.type !== "expense") throw new Error("Only an expense you paid can be split.");
      userEmail = expense.userEmail;
      const existing = await typedDb.debts
        .where("expenseId")
        .equals(expenseId)
        .filter((d) => !d.deleted)
        .toArray();
      const already = existing.reduce((s, d) => s + d.amount, 0);
      const check = validateShares(expense.amount - already, shares);
      if (!check.ok) throw new Error(check.error);
      const day = expense.transactionDate.slice(0, 10);
      const title = expense.counterParty || expense.note || expense.category;
      const now = Date.now();
      for (const share of shares) {
        const id = generateId();
        ids.push(id);
        await typedDb.debts.add({
          id,
          userEmail: expense.userEmail,
          person: share.person.trim(),
          normalizedPerson: normalizePerson(share.person),
          direction: "owed_to_me",
          amount: share.amount,
          reason: `Share of ${title}`,
          date: day,
          expenseId,
          debtKey: debtKeyOf(share.person, "owed_to_me", share.amount, day, expenseId),
          context: expense.context,
          createdAt: now,
          updatedAt: now,
          deleted: false,
          sourceDevice: "web",
          syncVersion: 1,
        });
      }
    });
    await dropFinanceCache(userEmail);
    return ids;
  },
};
