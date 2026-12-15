import { typedDb } from "../db/dexie";
import type { Loan, RecurrenceFrequency, RecurringTransaction } from "../db/types";
import { generateId } from "../lib/utils";
import { loanIsFinished } from "../features/finance/utils/loan";
import { advanceDue, anchorDayOf, dueItems, recurringKeyOf } from "../features/finance/utils/recurrence";
import { transactionsRepo } from "./transactionsRepo";

export type NewRecurring = {
  userEmail: string;
  title: string;
  category: string;
  amount: number;
  type: "income" | "expense";
  frequency: RecurrenceFrequency;
  /** First due date, YYYY-MM-DD */
  nextDueDate: string;
  counterParty?: string;
  note?: string;
  context?: "work" | "personal";
  endDate?: string;
  loanId?: string;
};

export type RecurringUpdate = Partial<
  Pick<RecurringTransaction, "title" | "category" | "amount" | "type" | "frequency" | "nextDueDate" | "counterParty" | "note" | "context" | "endDate" | "isActive">
>;

/** Thrown when a due date was already posted or skipped (a second tap, or another device got there first). */
export class AlreadyHandledError extends Error {
  constructor() {
    super("This payment was already posted or skipped.");
    this.name = "AlreadyHandledError";
  }
}

/**
 * Forgets the cached finance figures, so the next read recomputes them. Without this the assistant would
 * keep quoting the old "EMIs left" and commitments until the cache is 15 minutes old.
 */
export async function dropFinanceCache(userEmail: string): Promise<void> {
  await typedDb.analyticsCache.delete(`fin_${userEmail}`);
}

/** The ISO timestamp a transaction for a calendar day is stored with (same as the add form). */
const dayToIso = (day: string) => new Date(day).toISOString();

/**
 * Recurring payments. Nothing is posted by itself: `post` and `skip` are called when the user taps,
 * and each runs in one transaction so a double tap or a second device cannot post the same date twice.
 */
export const recurringRepo = {
  async getById(id: string): Promise<RecurringTransaction | undefined> {
    const row = await typedDb.recurringTransactions.get(id);
    return row && !row.deleted ? row : undefined;
  },

  async list(userEmail: string): Promise<RecurringTransaction[]> {
    const rows = await typedDb.recurringTransactions
      .where("userEmail")
      .equals(userEmail)
      .filter((r) => !r.deleted)
      .toArray();
    // A loan can be finished by an EMI typed in by hand; its reminder must not keep asking.
    const finished = new Set<string>();
    for (const loanId of new Set(rows.filter((r) => r.isActive && r.loanId).map((r) => r.loanId as string))) {
      const loan = await typedDb.loans.get(loanId);
      if (!loan || loan.deleted) continue;
      const paid = await typedDb.transactions.where("loanId").equals(loanId).filter((t) => !t.deleted).count();
      if (loanIsFinished(loan, paid)) finished.add(loanId);
    }
    return rows
      .map((r) => (r.loanId && finished.has(r.loanId) ? { ...r, isActive: false } : r))
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  },

  async listDue(userEmail: string, today: string): Promise<RecurringTransaction[]> {
    return dueItems(await this.list(userEmail), today);
  },

  async create(input: NewRecurring): Promise<string> {
    const id = generateId();
    const now = Date.now();
    await typedDb.recurringTransactions.add({
      ...input,
      id,
      anchorDay: anchorDayOf(input.nextDueDate),
      isActive: true,
      recurringKey: recurringKeyOf(input.title, input.amount, input.frequency),
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    });
    return id;
  },

  async update(id: string, updates: RecurringUpdate): Promise<boolean> {
    const row = await typedDb.recurringTransactions.get(id);
    if (!row || row.deleted) return false;
    const next = { ...row, ...updates };
    await typedDb.recurringTransactions.put({
      ...next,
      // Moving the due date moves the anchor with it.
      anchorDay: updates.nextDueDate ? anchorDayOf(updates.nextDueDate) : row.anchorDay,
      recurringKey: recurringKeyOf(next.title, next.amount, next.frequency),
      updatedAt: Date.now(),
      syncVersion: (row.syncVersion ?? 0) + 1,
    });
    return true;
  },

  /** Soft delete, so Drive sync can carry the removal to other devices. */
  async remove(id: string): Promise<void> {
    const row = await typedDb.recurringTransactions.get(id);
    if (!row) return;
    await typedDb.recurringTransactions.update(id, {
      deleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
      syncVersion: (row.syncVersion ?? 0) + 1,
    });
  },

  /**
   * Records the payment due on `expectedDue` as a real transaction and moves the item to its next
   * due date. `expectedDue` is the date the screen showed: if the item has moved on since, nothing is
   * written and AlreadyHandledError is thrown.
   */
  async post(id: string, expectedDue: string, options: { amount?: number; date?: string } = {}): Promise<{ transactionId: string; loanClosed: boolean }> {
    const result = await typedDb.transaction("rw", [typedDb.recurringTransactions, typedDb.transactions, typedDb.loans], async () => {
      const item = await typedDb.recurringTransactions.get(id);
      if (!item || item.deleted || !item.isActive || item.nextDueDate !== expectedDue) throw new AlreadyHandledError();

      const amount = options.amount ?? item.amount;
      const transactionId = await transactionsRepo.create({
        userEmail: item.userEmail,
        type: item.type,
        amount,
        category: item.category,
        categoryId: item.categoryId,
        walletId: item.walletId,
        counterParty: item.counterParty ?? item.title,
        // The due date is in the note, so the same payment posted on two devices has the same sync key.
        note: item.note ? `${item.note} (due ${item.nextDueDate})` : `${item.title} (due ${item.nextDueDate})`,
        transactionDate: dayToIso(options.date ?? item.nextDueDate),
        source: "manual",
        context: item.context,
        recurringId: item.id,
        loanId: item.loanId,
      });

      const closed = await advance(item);
      return { transactionId, loanClosed: closed, userEmail: item.userEmail };
    });
    await dropFinanceCache(result.userEmail);
    return { transactionId: result.transactionId, loanClosed: result.loanClosed };
  },

  /** Passes this due date without recording anything. */
  async skip(id: string, expectedDue: string): Promise<void> {
    await typedDb.transaction("rw", [typedDb.recurringTransactions, typedDb.loans, typedDb.transactions], async () => {
      const item = await typedDb.recurringTransactions.get(id);
      if (!item || item.deleted || !item.isActive || item.nextDueDate !== expectedDue) throw new AlreadyHandledError();
      await advance(item);
    });
  },
};

/** Moves an item to its next due date. Returns true when this closed its loan. */
async function advance(item: RecurringTransaction): Promise<boolean> {
  const loan = item.loanId ? await typedDb.loans.get(item.loanId) : undefined;
  const live = loan && !loan.deleted ? loan : undefined;
  let next = advanceDue(item.nextDueDate, item.frequency, item.anchorDay);
  let amount = item.amount;
  let isActive = item.isActive;
  let loanClosed = false;

  if (live?.customSchedule?.length) {
    // An irregular schedule lists each instalment's own date and amount; the reminder follows it.
    const entry = live.customSchedule.find((e) => e.date > item.nextDueDate);
    if (entry) {
      next = entry.date;
      amount = entry.amount;
    } else {
      next = item.nextDueDate;
      isActive = false;
    }
  } else if (item.endDate && next > item.endDate) {
    isActive = false;
  }

  if (live) {
    const paid = await typedDb.transactions
      .where("loanId")
      .equals(live.id)
      .filter((t) => !t.deleted)
      .count();
    if (loanIsFinished(live, paid)) {
      if (live.status !== "closed") {
        await typedDb.loans.put({ ...live, status: "closed", updatedAt: Date.now(), syncVersion: (live.syncVersion ?? 0) + 1 } as Loan);
        loanClosed = true;
      }
      isActive = false;
    }
  }

  await typedDb.recurringTransactions.put({
    ...item,
    amount,
    recurringKey: recurringKeyOf(item.title, amount, item.frequency),
    nextDueDate: next,
    lastPostedFor: item.nextDueDate,
    isActive,
    updatedAt: Date.now(),
    syncVersion: (item.syncVersion ?? 0) + 1,
  });
  return loanClosed;
}
