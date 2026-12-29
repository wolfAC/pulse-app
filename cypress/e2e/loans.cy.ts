import { typedDb } from "../../src/db/dexie";
import type { Loan, RecurringTransaction } from "../../src/db/types";
import { buildSchedule } from "../../src/features/finance/utils/loan";
import { recurringKeyOf, todayLocal } from "../../src/features/finance/utils/recurrence";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "loans-test@example.com", name: "Loan Tester", pin: "123456" };

const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayLocal(d);
};

const loanRows = () => cy.wrap(null).then(() => typedDb.loans.where("userEmail").equals(user.email).toArray());
const recurringRows = () => cy.wrap(null).then(() => typedDb.recurringTransactions.where("userEmail").equals(user.email).toArray());
const txRows = () => cy.wrap(null).then(() => typedDb.transactions.where("userEmail").equals(user.email).filter((t) => !t.deleted).toArray());

const openRecurringTab = () => {
  cy.visit("/finance");
  cy.get('[data-cy="page-tabs"]').contains("Commitments").click();
  cy.get('[data-cy="recurring-section"]', { timeout: 10000 }).should("exist");
};

/** Fills the Add loan form. Numbers are typed before any select is used (a closing select takes focus back for a moment). */
const fillLoan = (v: { title: string; principal: string; rate: string; tenure: string; lender?: string }) => {
  cy.get('[data-cy="commitments-add"]').click();
  cy.get('[data-cy="loan-add"]').click();
  cy.get('[data-cy="loan-title"]').type(v.title);
  if (v.lender) cy.get("#loan-lender").type(v.lender);
  cy.get('[data-cy="loan-principal-input"]').type(v.principal);
  cy.get('[data-cy="loan-rate"]').clear().type(v.rate);
  cy.get('[data-cy="loan-tenure"]').clear().type(v.tenure);
};

/** A loan of `tenure` months with its EMI reminder, seeded straight into the database. */
const seedLoan = (opts: { tenure: number; emi?: number; firstEmiDate?: string; paid?: number }) => {
  const emi = opts.emi ?? 10000;
  const first = opts.firstEmiDate ?? dayOffset(-1);
  const loanId = "loan-seed";
  const recurringId = "rec-seed";
  const now = Date.now();
  const sched = buildSchedule({ principal: emi * opts.tenure, annualRatePct: 0, tenureMonths: opts.tenure, rateType: "reducing", emiAmount: emi });
  const loan: Loan = {
    id: loanId, userEmail: user.email, title: "Bike loan", normalizedTitle: "bike loan", lender: "SBI", principal: emi * opts.tenure,
    annualRatePct: 0, rateType: "reducing", tenureMonths: opts.tenure, emiAmount: emi,
    totalPayable: sched.reduce((s, r) => s + r.payment, 0), totalInterest: 0, firstEmiDate: first, status: "active", recurringId,
    createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  const due = opts.paid ? dayOffset(-1) : first;
  const rec: RecurringTransaction = {
    id: recurringId, userEmail: user.email, title: "Bike loan EMI", category: "EMI & Loans", counterParty: "SBI", amount: emi, type: "expense",
    frequency: "monthly", anchorDay: Number(due.slice(8)), nextDueDate: due, isActive: true, loanId,
    recurringKey: recurringKeyOf("Bike loan EMI", emi, "monthly"), createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  const paidTx = Array.from({ length: opts.paid ?? 0 }, (_, i) => ({
    id: `tx-${i}`, userEmail: user.email, type: "expense" as const, amount: emi, category: "EMI & Loans", transactionDate: new Date(dayOffset(-30 * (i + 1))).toISOString(),
    loanId, syncStatus: "pending" as const, createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  }));
  return cy
    .wrap(null)
    .then(() => typedDb.loans.add(loan))
    .then(() => typedDb.recurringTransactions.add(rec))
    .then(() => typedDb.transactions.bulkAdd(paidTx));
};

/** A loan's figures and actions are in the pop-up its row opens. */
const openLoan = (title?: string) => {
  cy.get(title ? `[data-cy="loan-card"][data-loan-title="${title}"]` : '[data-cy="loan-card"]').find("button").click();
  return cy.get('[data-cy="loan-detail"]');
};
const closeLoan = () => {
  cy.get('[data-cy="loan-detail"] [data-cy="dialog-close-button"]').click();
  cy.get('[data-cy="loan-detail"]').should("not.exist");
};
const postDue = (title: string) => {
  cy.get(`[data-cy="due-row"][data-title="${title}"] button`).click();
  cy.get('[data-cy="recurring-post"]').click();
};

describe("Loans", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("works out the EMI, total interest and total payable as you type", () => {
    openRecurringTab();
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="loan-add"]').click();
    cy.get('[data-cy="loan-save"]').should("be.disabled");
    cy.get('[data-cy="loan-preview"]').should("contain", "Fill in the amount");
    cy.get('[data-cy="loan-title"]').type("Car loan");
    cy.get('[data-cy="loan-principal-input"]').type("500000");
    cy.get('[data-cy="loan-rate"]').clear().type("9");
    cy.get('[data-cy="loan-tenure"]').clear().type("60");
    cy.get('[data-cy="loan-preview-emi"]').should("have.text", "₹10,379.18");
    cy.get('[data-cy="loan-preview-total"]').invoke("text").should("match", /^₹6,22,75\d(\.\d\d)?$/);
    cy.get('[data-cy="loan-preview-interest"]').invoke("text").should("match", /^₹1,22,75\d(\.\d\d)?$/);
    cy.get('[data-cy="loan-save"]').should("not.be.disabled");

    // The lender's own EMI wins, and the totals follow it
    cy.get('[data-cy="loan-preview-total"]').invoke("text").then((before) => {
      cy.get('[data-cy="loan-emi-input"]').type("10400");
      cy.get('[data-cy="loan-preview-emi"]').should("have.text", "₹10,400");
      cy.get('[data-cy="loan-preview-total"]').should("not.have.text", before);
    });
  });

  it("saves the loan together with a monthly EMI reminder", () => {
    openRecurringTab();
    fillLoan({ title: "Car loan", lender: "HDFC Bank", principal: "500000", rate: "9", tenure: "60" });
    cy.get('[data-cy="loan-save"]').click();
    cy.contains("Loan added").should("exist");

    loanRows().then((loans) => {
      expect(loans).to.have.length(1);
      expect(loans[0]).to.include({ title: "Car loan", lender: "HDFC Bank", principal: 500000, annualRatePct: 9, tenureMonths: 60, emiAmount: 10379.18, status: "active", rateType: "reducing" });
      expect(loans[0].totalPayable).to.be.within(622750, 622752);
      expect(loans[0].totalInterest).to.be.within(122750, 122752);
      recurringRows().then((recs) => {
        expect(recs).to.have.length(1);
        expect(recs[0]).to.include({ category: "EMI & Loans", amount: 10379.18, frequency: "monthly", loanId: loans[0].id, counterParty: "HDFC Bank" });
        expect(recs[0].id).to.equal(loans[0].recurringId);
        expect(recs[0].nextDueDate).to.equal(todayLocal());
      });
    });

    openLoan("Car loan").within(() => {
      cy.get('[data-cy="loan-count"]').should("have.text", "0 of 60 EMIs paid");
      cy.get('[data-cy="loan-percent"]').should("have.text", "0% done");
      cy.get('[data-cy="loan-emi"]').should("have.text", "₹10,379.18");
      cy.get('[data-cy="loan-paid"]').should("have.text", "₹0");
    });
    cy.get('[data-cy="due-row"][data-title="Car loan EMI"]').should("exist");
    txRows().should("have.length", 0);
  });

  it("takes the tenure in years", () => {
    openRecurringTab();
    fillLoan({ title: "Home loan", principal: "2000000", rate: "8.5", tenure: "5" });
    cy.get('[data-cy="loan-tenure-unit"]').click();
    cy.get("[data-radix-popper-content-wrapper]").contains("Years").click();
    cy.get('[data-cy="loan-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");
    loanRows().then((loans) => expect(loans[0].tenureMonths).to.equal(60));
  });

  it("counts the EMI you post towards the loan, and shows what is done and what is left", () => {
    openRecurringTab();
    fillLoan({ title: "Car loan", lender: "HDFC Bank", principal: "500000", rate: "9", tenure: "60" });
    cy.get('[data-cy="loan-save"]').click();
    cy.contains("Loan added").should("exist");

    postDue("Car loan EMI");
    cy.contains("Payment recorded").should("exist");
    txRows().then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ amount: 10379.18, category: "EMI & Loans" });
      expect(rows[0].loanId).to.be.a("string");
    });
    openLoan("Car loan").within(() => {
      cy.get('[data-cy="loan-count"]').should("have.text", "1 of 60 EMIs paid");
      cy.get('[data-cy="loan-percent"]').should("have.text", "2% done");
      cy.get('[data-cy="loan-paid"]').should("have.text", "₹10,379.18");
      cy.get('[data-cy="loan-remaining"]').invoke("text").should("match", /^₹6,12,3\d\d(\.\d\d)?$/);
      cy.get('[data-cy="loan-outstanding"]').invoke("text").should("match", /^₹4,9\d,\d{3}(\.\d\d)?$/);
      cy.get('[data-cy="loan-status"]').should("have.text", "Active");
    });
  });

  it("goes by the transactions, so deleting a recorded EMI lowers the paid count", () => {
    seedLoan({ tenure: 6, paid: 2 });
    openRecurringTab();
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "2 of 6 EMIs paid");
    cy.get('[data-cy="loan-percent"]').should("have.text", "33% done");
    cy.wrap(null).then(() => typedDb.transactions.update("tx-0", { deleted: true }));
    cy.get('[data-cy="loan-count"]').should("have.text", "1 of 6 EMIs paid");
  });

  it("closes the loan and stops the reminder after the last EMI", () => {
    seedLoan({ tenure: 3, paid: 2 });
    openRecurringTab();
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "2 of 3 EMIs paid");
    closeLoan();
    postDue("Bike loan EMI");
    cy.contains("Loan fully paid").should("exist");
    openLoan();
    cy.get('[data-cy="loan-status"]').should("have.text", "Closed");
    cy.get('[data-cy="loan-percent"]').should("have.text", "100% done");
    cy.get('[data-cy="loan-remaining"]').should("have.text", "₹0");
    loanRows().then((loans) => expect(loans[0].status).to.equal("closed"));
    recurringRows().then((recs) => expect(recs[0].isActive).to.equal(false));
    cy.get('[data-cy="due-row"]').should("not.exist");
  });

  it("shows every instalment, with the paid ones ticked", () => {
    seedLoan({ tenure: 6, paid: 2 });
    openRecurringTab();
    openLoan();
    cy.get('[data-cy="loan-schedule-open"]').click();
    cy.get('[data-cy="schedule-row"]').should("have.length", 6);
    cy.get('[data-cy="schedule-row"][data-paid="true"]').should("have.length", 2);
    cy.get('[data-cy="schedule-row"][data-paid="false"]').should("have.length", 4);
  });

  it("deletes the loan and its reminder but keeps the EMIs already recorded", () => {
    seedLoan({ tenure: 6, paid: 2 });
    openRecurringTab();
    openLoan();
    cy.get('[data-cy="loan-delete"]').click();
    cy.get('[data-cy="loan-delete-confirm"]').click();
    cy.contains("Loan deleted").should("exist");
    cy.get('[data-cy="loan-card"]').should("not.exist");
    loanRows().then((loans) => expect(loans[0].deleted).to.equal(true));
    recurringRows().then((recs) => expect(recs[0].deleted).to.equal(true));
    txRows().should("have.length", 2);
  });
});

describe("Loans: entered as EMI and months left", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  /** Opens the loan dialog on its "EMI and months left" tab and fills the plain-number fields. */
  const fillQuick = (v: { title: string; emi?: string; left?: string; paid?: string }) => {
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="loan-add"]').click();
    cy.get('[data-cy="loan-mode-quick"]').click();
    cy.get('[data-cy="quick-title"]').type(v.title);
    if (v.emi) cy.get('[data-cy="quick-emi"]').type(v.emi);
    if (v.left) cy.get('[data-cy="quick-left"]').type(v.left);
    if (v.paid) cy.get('[data-cy="quick-paid"]').type(v.paid);
  };

  it("works out what is left from the EMI and the number of instalments, with no interest", () => {
    openRecurringTab();
    fillQuick({ title: "KreditBee", emi: "3600", left: "4" });
    cy.get('[data-cy="quick-preview-total"]').should("have.text", "₹14,400");
    cy.get('[data-cy="quick-preview-count"]').should("have.text", "4");
    cy.get('[data-cy="quick-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");

    loanRows().then((loans) => {
      expect(loans).to.have.length(1);
      expect(loans[0]).to.include({ title: "KreditBee", mode: "quick", annualRatePct: 0, principal: 14400, tenureMonths: 4, emiAmount: 3600, totalInterest: 0, priorPaidCount: 0, status: "active" });
    });
    recurringRows().then((recs) => {
      expect(recs).to.have.length(1);
      expect(recs[0]).to.include({ amount: 3600, frequency: "monthly", category: "EMI & Loans" });
      expect(recs[0].nextDueDate).to.equal(todayLocal());
    });
    openLoan("KreditBee").within(() => {
      cy.get('[data-cy="loan-count"]').should("have.text", "0 of 4 EMIs paid");
      cy.get('[data-cy="loan-remaining"]').should("have.text", "₹14,400");
      cy.get('[data-cy="loan-left"]').should("have.text", "4");
      cy.get('[data-cy="loan-interest"]').should("not.exist");
      cy.get('[data-cy="loan-outstanding"]').should("not.exist");
    });
  });

  it("counts instalments that were paid before it was tracked", () => {
    openRecurringTab();
    fillQuick({ title: "KreditBee", emi: "3600", left: "4", paid: "2" });
    cy.get('[data-cy="quick-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");
    openLoan("KreditBee").within(() => {
      cy.get('[data-cy="loan-count"]').should("have.text", "2 of 6 EMIs paid");
      cy.get('[data-cy="loan-percent"]').should("have.text", "33% done");
      cy.get('[data-cy="loan-paid"]').should("have.text", "₹7,200");
      cy.get('[data-cy="loan-remaining"]').should("have.text", "₹14,400");
    });
    closeLoan();
    // Posting the due EMI moves it on by one
    postDue("KreditBee EMI");
    cy.contains("Payment recorded").should("exist");
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "3 of 6 EMIs paid");
  });

  it("will not save without the EMI and the instalments left", () => {
    openRecurringTab();
    fillQuick({ title: "KreditBee" });
    cy.get('[data-cy="quick-save"]').should("be.disabled");
    cy.get('[data-cy="quick-preview"]').should("contain", "Enter the EMI");
    cy.get('[data-cy="quick-emi"]').type("3600");
    cy.get('[data-cy="quick-save"]').should("be.disabled");
    cy.get('[data-cy="quick-left"]').type("4");
    cy.get('[data-cy="quick-save"]').should("not.be.disabled");
  });

  it("reads a pasted schedule, says which lines it could not read, and the reminder follows it", () => {
    const d1 = dayOffset(-1);
    const d2 = dayOffset(30);
    const d3 = dayOffset(60);
    openRecurringTab();
    fillQuick({ title: "Moneyview" });
    cy.get('[data-cy="quick-schedule-toggle"]').click();
    cy.get('[data-cy="quick-schedule"]').type(`${d1}  5,520.77{enter}${d2}  4,000{enter}oops this line{enter}${d3}  3,000.55`);
    cy.get('[data-cy="quick-schedule-errors"]').should("contain", "Line 3 could not be read");
    cy.get('[data-cy="quick-save"]').should("be.disabled");
    // fix the bad line
    cy.get('[data-cy="quick-schedule"]').clear().type(`${d1}  5,520.77{enter}${d2}  4,000{enter}${d3}  3,000.55`);
    cy.get('[data-cy="quick-schedule-errors"]').should("not.exist");
    cy.get('[data-cy="quick-preview-total"]').should("have.text", "₹12,521.32");
    cy.get('[data-cy="quick-preview-count"]').should("have.text", "3");
    cy.get('[data-cy="quick-preview-last"]').should("have.text", d3);
    cy.get('[data-cy="quick-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");

    loanRows().then((loans) => {
      expect(loans[0].customSchedule).to.have.length(3);
      expect(loans[0]).to.include({ tenureMonths: 3, emiAmount: 5520.77 });
    });
    recurringRows().then((recs) => {
      expect(recs[0]).to.include({ amount: 5520.77, nextDueDate: d1, endDate: d3 });
    });

    // Post the first one: the reminder moves to the second entry's own date and amount
    postDue("Moneyview EMI");
    cy.contains("Payment recorded").should("exist");
    recurringRows().then((recs) => expect(recs[0]).to.include({ amount: 4000, nextDueDate: d2, isActive: true }));
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "1 of 3 EMIs paid");
    cy.get('[data-cy="loan-remaining"]').should("have.text", "₹7,000.55");
    // schedule dialog shows the listed dates, first one ticked
    cy.get('[data-cy="loan-schedule-open"]').click();
    cy.get('[data-cy="schedule-row"]').should("have.length", 3);
    cy.get('[data-cy="schedule-row"][data-paid="true"]').should("have.length", 1);
    cy.get(`[data-cy="schedule-row"][data-date="${d2}"]`).should("contain", "4,000");
  });

  it("links past payments from a statement, and does not count them twice", () => {
    openRecurringTab();
    fillQuick({ title: "KreditBee", emi: "3600", left: "4", paid: "2" });
    cy.get('[data-cy="quick-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");
    const old = (n: number) => new Date(dayOffset(-30 * n)).toISOString();
    cy.wrap(null).then(() =>
      typedDb.transactions.bulkAdd(
        [
          { id: "k1", counterParty: "KREDITBEE", amount: 3600, transactionDate: old(1), category: "EMI & Loans" },
          { id: "k2", counterParty: "KreditBee", amount: 3600, transactionDate: old(2), category: "Other" },
          { id: "s1", counterParty: "Swiggy", amount: 3600, transactionDate: old(1), category: "Food & Dining" },
        ].map((t) => ({
          ...t,
          userEmail: user.email,
          type: "expense" as const,
          syncStatus: "pending" as const,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          deleted: false,
          sourceDevice: "web",
          syncVersion: 1,
        })),
      ),
    );
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Commitments").click();
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "2 of 6 EMIs paid");
    cy.get('[data-cy="loan-link-open"]').click();
    cy.get('[data-cy="link-row"]').should("have.length", 2); // Swiggy is not offered
    cy.get('[data-cy="link-check"]').should("have.attr", "data-state", "checked"); // both are strong matches
    cy.get('[data-cy="link-confirm"]').should("contain", "Link 2").click();
    cy.contains("2 payments linked").should("exist");

    cy.wrap(null).then(() => typedDb.transactions.bulkGet(["k1", "k2", "s1"])).then(([k1, k2, s1]) => {
      expect(k1?.loanId).to.be.a("string");
      expect(k2?.loanId).to.be.a("string");
      expect(s1?.loanId).to.equal(undefined);
    });
    loanRows().then((loans) => expect(loans[0]).to.include({ priorPaidCount: 0, priorPaidAmount: 0 }));
    // still 2 of 6: the two payments now come from the saved transactions instead of the typed-in number
    openLoan();
    cy.get('[data-cy="loan-count"]').should("have.text", "2 of 6 EMIs paid");
    cy.get('[data-cy="loan-paid"]').should("have.text", "₹7,200");
    cy.get('[data-cy="loan-percent"]').should("have.text", "33% done");
  });

  it("offers nothing to link when no saved payment mentions the loan", () => {
    openRecurringTab();
    fillQuick({ title: "KreditBee", emi: "3600", left: "4" });
    cy.get('[data-cy="quick-save"]').should("not.be.disabled").click();
    cy.contains("Loan added").should("exist");
    openLoan();
    cy.get('[data-cy="loan-link-open"]').click();
    cy.get('[data-cy="link-empty"]').should("exist");
    cy.get('[data-cy="link-confirm"]').should("be.disabled");
  });
});
