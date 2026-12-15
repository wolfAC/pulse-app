import { typedDb } from "../db/dexie";
import type { Loan, LoanRateType, Transaction } from "../db/types";
import { generateId } from "../lib/utils";
import { dueDateOf, loanTotals, quickLoanFields, round2, type ScheduleEntry } from "../features/finance/utils/loan";
import { linkCandidates, type LinkCandidate } from "../features/finance/utils/loan-link";
import { LOAN_CATEGORY } from "../features/finance/utils/commitments";
import { dropFinanceCache, recurringRepo } from "./recurringRepo";

type LoanBase = {
  userEmail: string;
  title: string;
  lender?: string;
  context?: "work" | "personal";
};

/** A loan entered from its terms: amount, interest rate and tenure. */
export type NewTermsLoan = LoanBase & {
  mode?: "terms";
  principal: number;
  annualRatePct: number;
  rateType: LoanRateType;
  tenureMonths: number;
  /** The EMI to use; the formula's figure when left out. */
  emiAmount?: number;
  /** YYYY-MM-DD */
  firstEmiDate: string;
};

/** A loan entered the way people usually know it: the EMI and how many are left. */
export type NewQuickLoan = LoanBase & {
  mode: "quick";
  emi: number;
  left: number;
  /** Already paid before this was tracked */
  paid?: number;
  /** YYYY-MM-DD */
  nextEmiDate: string;
  /** Instalments still to come when the amounts differ; replaces `emi` and `left` */
  schedule?: ScheduleEntry[];
};

export type NewLoan = NewTermsLoan | NewQuickLoan;

export interface PaidStats {
  count: number;
  amount: number;
}

type LoanFields = Pick<
  Loan,
  | "principal"
  | "annualRatePct"
  | "rateType"
  | "tenureMonths"
  | "emiAmount"
  | "totalPayable"
  | "totalInterest"
  | "firstEmiDate"
  | "mode"
  | "priorPaidCount"
  | "priorPaidAmount"
  | "customSchedule"
  | "emiDay"
>;

export const loansRepo = {
  async getById(id: string): Promise<Loan | undefined> {
    const row = await typedDb.loans.get(id);
    return row && !row.deleted ? row : undefined;
  },

  async list(userEmail: string): Promise<Loan[]> {
    const rows = await typedDb.loans
      .where("userEmail")
      .equals(userEmail)
      .filter((l) => !l.deleted)
      .toArray();
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  },

  /** Instalments paid so far for each loan, counted from the saved (not deleted) transactions that carry its id. */
  async paidByLoan(userEmail: string): Promise<Record<string, PaidStats>> {
    const rows = await typedDb.transactions
      .where("userEmail")
      .equals(userEmail)
      .filter((t) => !t.deleted && !!t.loanId)
      .toArray();
    const out: Record<string, PaidStats> = {};
    for (const t of rows) {
      const id = t.loanId as string;
      out[id] ??= { count: 0, amount: 0 };
      out[id].count += 1;
      out[id].amount += t.amount;
    }
    return out;
  },

  /** Saves the loan together with a monthly EMI reminder, or neither. */
  async create(input: NewLoan): Promise<{ id: string; recurringId: string }> {
    const created = await typedDb.transaction("rw", [typedDb.loans, typedDb.recurringTransactions], async () => {
      const id = generateId();
      const now = Date.now();
      let fields: LoanFields;
      let firstDue: string;
      let firstAmount: number;
      let endDate: string;

      if (input.mode === "quick") {
        const hasSchedule = !!input.schedule?.length;
        if (!hasSchedule && !(input.emi > 0)) throw new Error("Enter the EMI.");
        if (!hasSchedule && !(input.left >= 1)) throw new Error("Say how many instalments are left.");
        const q = quickLoanFields({ emi: input.emi, left: input.left, paid: input.paid, nextEmiDate: input.nextEmiDate, schedule: input.schedule });
        if (q.tenureMonths > 600) throw new Error("That is too many instalments.");
        const custom = q.customSchedule;
        fields = {
          principal: q.principal,
          annualRatePct: 0,
          rateType: "reducing",
          tenureMonths: q.tenureMonths,
          emiAmount: q.emiAmount,
          totalPayable: custom ? round2(custom.reduce((s, e) => s + e.amount, 0)) : round2(q.emiAmount * q.tenureMonths),
          totalInterest: 0,
          firstEmiDate: q.firstEmiDate,
          mode: "quick",
          priorPaidCount: q.priorPaidCount,
          priorPaidAmount: q.priorPaidAmount,
          customSchedule: custom,
          emiDay: q.emiDay,
        };
        firstDue = custom ? custom[0].date : input.nextEmiDate;
        firstAmount = custom ? custom[0].amount : q.emiAmount;
        endDate = custom ? custom[custom.length - 1].date : dueDateOf(q.firstEmiDate, q.tenureMonths - 1, q.emiDay);
      } else {
        const terms = {
          principal: input.principal,
          annualRatePct: input.annualRatePct,
          tenureMonths: input.tenureMonths,
          rateType: input.rateType,
        };
        const totals = loanTotals(terms, input.emiAmount, input.firstEmiDate);
        if (!(totals.emi > 0)) throw new Error("Could not work out the EMI from these details.");
        fields = {
          ...terms,
          emiAmount: totals.emi,
          totalPayable: totals.totalPayable,
          totalInterest: totals.totalInterest,
          firstEmiDate: input.firstEmiDate,
          mode: "terms",
        };
        firstDue = input.firstEmiDate;
        firstAmount = totals.emi;
        endDate = dueDateOf(input.firstEmiDate, input.tenureMonths - 1);
      }

      const recurringId = await recurringRepo.create({
        userEmail: input.userEmail,
        title: `${input.title} EMI`,
        category: LOAN_CATEGORY,
        amount: firstAmount,
        type: "expense",
        frequency: "monthly",
        nextDueDate: firstDue,
        counterParty: input.lender || input.title,
        context: input.context,
        endDate,
        loanId: id,
      });

      await typedDb.loans.add({
        ...fields,
        id,
        userEmail: input.userEmail,
        title: input.title,
        normalizedTitle: input.title.toLowerCase().replace(/\s+/g, " ").trim(),
        lender: input.lender,
        status: "active",
        recurringId,
        context: input.context,
        createdAt: now,
        updatedAt: now,
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      });
      return { id, recurringId };
    });
    await dropFinanceCache(input.userEmail);
    return created;
  },

  /** Saved payments that look like this loan's, not yet counted towards it. Best match first. */
  async linkCandidates(loanId: string): Promise<LinkCandidate<Transaction>[]> {
    const loan = await typedDb.loans.get(loanId);
    if (!loan || loan.deleted) return [];
    const txs = await typedDb.transactions
      .where("userEmail")
      .equals(loan.userEmail)
      .filter((t) => !t.deleted && t.type === "expense" && !t.loanId)
      .toArray();
    return linkCandidates(loan, txs);
  },

  /**
   * Counts the chosen payments towards the loan. Anything the user had said was "already paid" before
   * tracking is lowered by what is linked now, so no instalment is counted twice.
   */
  async linkTransactions(loanId: string, txIds: string[]): Promise<{ linked: number; amount: number }> {
    let linked = 0;
    let amount = 0;
    let userEmail = "";
    await typedDb.transaction("rw", [typedDb.transactions, typedDb.loans], async () => {
      const loan = await typedDb.loans.get(loanId);
      if (!loan || loan.deleted) throw new Error("That loan no longer exists.");
      userEmail = loan.userEmail;
      for (const id of txIds) {
        const tx = await typedDb.transactions.get(id);
        if (!tx || tx.deleted || tx.type !== "expense" || tx.loanId) continue;
        await typedDb.transactions.update(id, {
          loanId,
          updatedAt: Date.now(),
          syncStatus: "pending",
          syncVersion: (tx.syncVersion ?? 0) + 1,
        });
        linked += 1;
        amount += tx.amount;
      }
      if (linked > 0 && !loan.customSchedule?.length) {
        await typedDb.loans.update(loanId, {
          priorPaidCount: Math.max(0, (loan.priorPaidCount ?? 0) - linked),
          priorPaidAmount: Math.max(0, round2((loan.priorPaidAmount ?? 0) - amount)),
          updatedAt: Date.now(),
          syncVersion: (loan.syncVersion ?? 0) + 1,
        });
      }
    });
    if (linked > 0) await dropFinanceCache(userEmail);
    return { linked, amount: round2(amount) };
  },

  /** Removes the loan and its EMI reminder. Transactions already posted stay as they are. */
  async remove(id: string): Promise<void> {
    const loan = await typedDb.loans.get(id);
    if (!loan) return;
    await typedDb.transaction("rw", [typedDb.loans, typedDb.recurringTransactions], async () => {
      const now = Date.now();
      await typedDb.loans.update(id, { deleted: true, deletedAt: now, updatedAt: now, syncVersion: (loan.syncVersion ?? 0) + 1 });
      if (loan.recurringId) await recurringRepo.remove(loan.recurringId);
    });
    await dropFinanceCache(loan.userEmail);
  },
};
