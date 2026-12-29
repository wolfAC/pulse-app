import { typedDb } from "../../src/db/dexie";
import type { Loan, RecurringTransaction } from "../../src/db/types";
import { buildDomainContext, type AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { actAsPremium, financeAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";
import { recurringKeyOf, todayLocal } from "../../src/features/finance/utils/recurrence";

const user = { email: "emi-commit@example.com", name: "Commit Tester", pin: "123456" };

const NOW = () => Date.now();
const iso = (day: string) => new Date(day).toISOString();
const today = () => todayLocal();
const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayLocal(d);
};

type Tx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  counterParty?: string;
  loanId?: string;
  recurringId?: string;
  createdAt?: number;
  day?: string;
};

const addTx = (rows: Tx[]) =>
  cy.wrap(null).then(() =>
    typedDb.transactions.bulkAdd(
      rows.map((r) => ({
        id: r.id,
        userEmail: user.email,
        type: r.type,
        amount: r.amount,
        category: r.category,
        counterParty: r.counterParty,
        loanId: r.loanId,
        recurringId: r.recurringId,
        transactionDate: iso(r.day ?? today()),
        syncStatus: "pending" as const,
        createdAt: r.createdAt ?? NOW(),
        updatedAt: NOW(),
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      })),
    ),
  );

const addLoan = (tenure: number, extra: Partial<Loan> = {}) => {
  const loan: Loan = {
    id: "loan-1", userEmail: user.email, title: "Car loan", normalizedTitle: "car loan", lender: "HDFC Bank", principal: 120000,
    annualRatePct: 0, rateType: "reducing", tenureMonths: tenure, emiAmount: 120000 / tenure, totalPayable: 120000, totalInterest: 0,
    firstEmiDate: dayOffset(-60), status: "active", recurringId: "rec-1", createdAt: NOW(), updatedAt: NOW(), deleted: false,
    sourceDevice: "web", syncVersion: 1, ...extra,
  };
  const rec: RecurringTransaction = {
    id: "rec-1", userEmail: user.email, title: "Car loan EMI", category: "EMI & Loans", counterParty: "HDFC Bank", amount: loan.emiAmount, type: "expense",
    frequency: "monthly", anchorDay: Number(dayOffset(-1).slice(8)), nextDueDate: dayOffset(-1), isActive: true, loanId: loan.id,
    recurringKey: recurringKeyOf("Car loan EMI", loan.emiAmount, "monthly"), createdAt: NOW(), updatedAt: NOW(), deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  return cy.wrap(null).then(() => typedDb.loans.add(loan)).then(() => typedDb.recurringTransactions.add(rec));
};

describe("Fixed commitments", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
    actAsPremium();
  });

  it("shows the month's EMIs and recurring payments apart from other spending on the Analytics tab", () => {
    addTx([
      { id: "t1", type: "income", amount: 50000, category: "Salary", counterParty: "Acme" },
      { id: "t2", type: "expense", amount: 12000, category: "EMI & Loans", counterParty: "HDFC Bank" },
      { id: "t3", type: "expense", amount: 3000, category: "Bills & Utilities", counterParty: "Landlord", recurringId: "rec-x" },
      { id: "t4", type: "expense", amount: 5000, category: "Food & Dining", counterParty: "Swiggy" },
    ]);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.get('[data-cy="fixed-commitments"]', { timeout: 10000 }).within(() => {
      cy.get('[data-cy="fixed-total"]').should("have.text", "₹15,000");
      cy.get('[data-cy="fixed-share"]').should("have.text", "75%"); // 15,000 of 20,000 spent
      cy.get('[data-cy="fixed-left"]').should("have.text", "₹35,000"); // 50,000 income - 15,000
      cy.get('[data-cy="fixed-item"]').should("have.length", 2);
      cy.get('[data-cy="fixed-item"]').first().should("contain", "HDFC Bank").and("contain", "12,000");
    });
  });

  it("leaves the card out when there are no fixed commitments", () => {
    addTx([
      { id: "t1", type: "income", amount: 50000, category: "Salary" },
      { id: "t2", type: "expense", amount: 5000, category: "Food & Dining" },
    ]);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.contains("Budget vs actual", { timeout: 10000 }).should("exist");
    cy.get('[data-cy="fixed-commitments"]').should("not.exist");
  });

  it("the analytics worker works out the commitments and loan progress, and does not call an EMI a subscription", () => {
    const monthAgo = (n: number) => NOW() - n * 30 * 24 * 60 * 60 * 1000;
    addLoan(12);
    addTx([
      { id: "t1", type: "income", amount: 50000, category: "Salary" },
      { id: "t2", type: "expense", amount: 10000, category: "EMI & Loans", counterParty: "HDFC Bank", loanId: "loan-1" },
      { id: "t3", type: "expense", amount: 10000, category: "EMI & Loans", counterParty: "HDFC Bank", loanId: "loan-1", createdAt: monthAgo(1), day: dayOffset(-30) },
      { id: "t4", type: "expense", amount: 10000, category: "EMI & Loans", counterParty: "HDFC Bank", loanId: "loan-1", createdAt: monthAgo(2), day: dayOffset(-60) },
      // a real subscription on the same monthly pattern
      { id: "t5", type: "expense", amount: 499, category: "Entertainment", counterParty: "Netflix", createdAt: NOW() },
      { id: "t6", type: "expense", amount: 499, category: "Entertainment", counterParty: "Netflix", createdAt: monthAgo(1), day: dayOffset(-30) },
      { id: "t7", type: "expense", amount: 499, category: "Entertainment", counterParty: "Netflix", createdAt: monthAgo(2), day: dayOffset(-60) },
    ]);
    // Login already cached an empty result; forget it so the next read recomputes with what was just added.
    cy.wrap(null).then(() => typedDb.analyticsCache.delete(`fin_${user.email}`));
    cy.visit("/"); // the dashboard asks for the analytics

    type Cache = { data: { currentMonth: { fixedCommitments?: { total: number; items: { name: string; amount: number }[] }; recurringSubscriptions: string[] }; loans?: Array<Record<string, unknown>> } };
    const poll = (tries: number): Cypress.Chainable<Cache | undefined> =>
      cy
        .wrap(null)
        .then(() => typedDb.analyticsCache.get(`fin_${user.email}`))
        .then((entry) => {
          const found = entry as unknown as Cache | undefined;
          if (found?.data?.loans || tries <= 0) return cy.wrap(found);
          return cy.wait(500).then(() => poll(tries - 1));
        });

    poll(40).then((entry) => {
      expect(entry, "analytics cache entry").to.not.equal(undefined);
      const fin = entry!.data;
      expect(fin.currentMonth.fixedCommitments?.total).to.equal(10000);
      expect(fin.currentMonth.fixedCommitments?.items[0]).to.deep.equal({ name: "HDFC Bank", amount: 10000 });
      expect(fin.currentMonth.recurringSubscriptions).to.include("Netflix");
      expect(fin.currentMonth.recurringSubscriptions).not.to.include("HDFC Bank");
      expect(fin.loans).to.have.length(1);
      expect(fin.loans![0]).to.include({ title: "Car loan", paidCount: 3, tenureMonths: 12, emisLeft: 9, paidAmount: 30000, remainingAmount: 90000, percentDone: 25, closed: false });
    });
  });

  it("drops the cached figures when an EMI is posted, so the assistant never quotes old ones", () => {
    addLoan(12);
    cy.wrap(null).then(() => typedDb.analyticsCache.put({ id: `fin_${user.email}`, period: "monthly", data: {}, userEmail: user.email, windowStart: 0, windowEnd: 0, createdAt: NOW() } as never));
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Commitments").click();
    cy.get('[data-cy="due-row"] button').click();
    cy.get('[data-cy="recurring-post"]').click();
    cy.contains("Payment recorded").should("exist");
    // The old entry is gone (the screen may already have recomputed a fresh one, which has real data in it).
    cy.wrap(null).then(() => typedDb.analyticsCache.get(`fin_${user.email}`)).then((entry) => {
      const data = (entry as unknown as { data?: { loans?: unknown[] } } | undefined)?.data;
      expect(entry == null || Array.isArray(data?.loans)).to.equal(true);
    });
  });

  it("links an EMI typed in by hand to a loan, and counts it", () => {
    addLoan(12, { firstEmiDate: dayOffset(-1) });
    cy.wrap(null).then(() => typedDb.recurringTransactions.update("rec-1", { nextDueDate: dayOffset(30), isActive: true }));
    cy.visit("/finance/transaction/add");
    cy.get('[data-cy="currency-amount-input"]', { timeout: 10000 }).type("10000");
    cy.get('[data-cy="transaction-category-select"]').click();
    cy.get('[role="option"]').contains("EMI & Loans").click();
    cy.get('[role="listbox"]').should("not.exist");
    cy.get('[data-cy="transaction-loan-select"]').click();
    cy.get("[data-radix-popper-content-wrapper]").contains("Car loan").click();
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();
    cy.contains("Transaction added").should("exist");
    // Opened by its address, so it ends on Finance. Leaving earlier can end up there instead.
    cy.location("pathname").should("eq", "/finance");
    cy.wrap(null)
      .then(() => typedDb.transactions.where("userEmail").equals(user.email).toArray())
      .then((rows) => {
        expect(rows).to.have.length(1);
        expect(rows[0]).to.include({ amount: 10000, category: "EMI & Loans", loanId: "loan-1" });
      });
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Commitments").click();
    cy.get('[data-cy="loan-card"] button', { timeout: 10000 }).click();
    cy.get('[data-cy="loan-count"]').should("have.text", "1 of 12 EMIs paid");
  });

  it("offers no loan picker for other categories", () => {
    addLoan(12);
    cy.visit("/finance/transaction/add");
    cy.get('[data-cy="transaction-category-select"]', { timeout: 10000 }).click();
    cy.get('[role="option"]').contains("Food & Dining").click();
    cy.get('[data-cy="transaction-loan-select"]').should("not.exist");
  });

  it("stops reminding about a loan that a hand-typed EMI has just finished", () => {
    addLoan(2);
    addTx([
      { id: "p1", type: "expense", amount: 60000, category: "EMI & Loans", counterParty: "HDFC Bank", loanId: "loan-1" },
      { id: "p2", type: "expense", amount: 60000, category: "EMI & Loans", counterParty: "HDFC Bank", loanId: "loan-1" },
    ]);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]').contains("Commitments").click();
    cy.get('[data-cy="loan-card"] button', { timeout: 10000 }).click();
    cy.get('[data-cy="loan-status"]', { timeout: 10000 }).should("have.text", "Closed");
    cy.get('[data-cy="due-row"]').should("not.exist");
    cy.get('[data-cy="due-banner"]').should("not.exist");
  });
});

describe("Fixed commitments in the assistant's facts", () => {
  const baseFinance = (extra: Record<string, unknown>) =>
    ({ finance: { ...financeAnalytics, currentMonth: { ...financeAnalytics.currentMonth, ...extra } } }) as unknown as AnalyticsInput;

  it("adds the commitments and what is left after them", () => {
    const ctx = buildDomainContext(
      "finance",
      baseFinance({ fixedCommitments: { total: 22000, sharePct: 35, afterCommitments: 63000, items: [{ name: "HDFC Bank", amount: 15000 }, { name: "Rent", amount: 7000 }] } }),
      1000,
    );
    expect(ctx.text).to.contain("Fixed commitments (EMIs, loans, recurring payments): 22000 (35% of expenses)");
    expect(ctx.text).to.contain("Income left after fixed commitments: 63000");
    expect(ctx.text).to.contain("Biggest fixed payments: HDFC Bank 15000, Rent 7000");
  });

  it("states where each loan stands, already worked out", () => {
    const ctx = buildDomainContext(
      "finance",
      {
        finance: {
          ...financeAnalytics,
          loans: [
            { title: "Car loan", emi: 10379.18, paidCount: 7, tenureMonths: 60, emisLeft: 53, paidAmount: 72654.26, remainingAmount: 550096.54, totalPayable: 622750.8, percentDone: 12, nextEmiDate: "2027-01-10", closed: false },
            { title: "Phone", emi: 2000, paidCount: 6, tenureMonths: 6, emisLeft: 0, paidAmount: 12000, remainingAmount: 0, totalPayable: 12000, percentDone: 100, closed: true },
          ],
        },
      } as unknown as AnalyticsInput,
      1000,
    );
    expect(ctx.text).to.contain("Loan Car loan: 7 of 60 EMIs paid (12% done), 53 EMIs left, 550096.54 left to pay, EMI 10379.18, next EMI 2027-01-10");
    expect(ctx.text).to.contain("Loan Phone: fully paid (6 EMIs)");
  });

  it("adds nothing when there are no commitments or loans", () => {
    const ctx = buildDomainContext("finance", { finance: financeAnalytics } as unknown as AnalyticsInput, 1000);
    expect(ctx.text).not.to.contain("Fixed commitments");
    expect(ctx.text).not.to.contain("Loan ");
  });
});
