import { typedDb } from "../../src/db/dexie";
import type { RecurringTransaction } from "../../src/db/types";
import { advanceDue, recurringKeyOf, todayLocal } from "../../src/features/finance/utils/recurrence";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "recurring-test@example.com", name: "Recurring Tester", pin: "123456" };

/** A local calendar day `n` days from today, as YYYY-MM-DD. */
const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayLocal(d);
};

const seed = (over: Partial<RecurringTransaction> = {}) => {
  const base: RecurringTransaction = {
    id: `rec-${Math.random().toString(36).slice(2)}`,
    userEmail: user.email,
    title: "Car EMI",
    category: "EMI & Loans",
    counterParty: "HDFC Bank",
    amount: 10000,
    type: "expense",
    frequency: "monthly",
    anchorDay: 15,
    nextDueDate: dayOffset(-1),
    isActive: true,
    recurringKey: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    deleted: false,
    sourceDevice: "web",
    syncVersion: 1,
  };
  const row = { ...base, ...over };
  row.recurringKey = recurringKeyOf(row.title, row.amount, row.frequency);
  return cy.wrap(null).then(() => typedDb.recurringTransactions.add(row)).then(() => row);
};

const recurringRows = () => cy.wrap(null).then(() => typedDb.recurringTransactions.where("userEmail").equals(user.email).toArray());
const txRows = () => cy.wrap(null).then(() => typedDb.transactions.where("userEmail").equals(user.email).filter((t) => !t.deleted).toArray());

const openRecurringTab = () => {
  cy.visit("/finance");
  cy.get('[data-cy="finance-tabs"]').contains("Commitments").click();
  cy.get('[data-cy="recurring-section"]', { timeout: 10000 }).should("exist");
};

const dueRow = (title = "Car EMI") => cy.get(`[data-cy="due-row"][data-title="${title}"]`);

describe("Recurring payments", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("shows an empty state with a way to add one", () => {
    openRecurringTab();
    cy.contains("No recurring payments or loans yet").should("exist");
    cy.get('[data-cy="recurring-empty-add"]').click();
    cy.get('[data-cy="recurring-dialog"]').should("be.visible");
  });

  it("adds a recurring payment, which is due straight away when it starts today", () => {
    openRecurringTab();
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="recurring-add"]').click();
    cy.get('[data-cy="recurring-save"]').should("be.disabled");
    cy.get('[data-cy="recurring-title"]').type("Home EMI");
    // Category is a searchable picker (a dialog on desktop, a sheet on phones).
    cy.get('[data-cy="recurring-category-select"]').click();
    cy.get('[role="option"]').contains("EMI & Loans").click();
    cy.get('[role="listbox"]').should("not.exist");
    cy.get('[data-cy="recurring-amount-input"]').type("25000");
    cy.get('[data-cy="recurring-save"]').should("not.be.disabled").click();
    cy.contains("Recurring payment added").should("exist");
    dueRow("Home EMI").within(() => {
      cy.get('[data-cy="due-label"]').should("contain", "Due today");
      cy.get('[data-cy="due-amount"]').should("contain", "25,000");
    });
    recurringRows().then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ title: "Home EMI", category: "EMI & Loans", amount: 25000, frequency: "monthly", isActive: true, deleted: false });
      expect(rows[0].nextDueDate).to.equal(todayLocal());
      expect(rows[0].anchorDay).to.equal(new Date().getDate());
      expect(rows[0].recurringKey).to.equal("home emi|25000|monthly");
    });
    txRows().should("have.length", 0); // adding one records nothing
  });

  it("reminds on other tabs while something is due", () => {
    seed();
    cy.visit("/finance");
    cy.get('[data-cy="due-banner"]', { timeout: 10000 }).should("contain", "Car EMI is due");
    cy.get('[data-cy="due-banner"]').click();
    cy.get('[data-cy="recurring-section"]').should("exist");
    cy.get('[data-cy="due-banner"]').should("not.exist");
  });

  it("posts a due payment as a transaction and moves to next month", () => {
    const due = dayOffset(-1);
    seed({ nextDueDate: due });
    openRecurringTab();
    dueRow().find('[data-cy="due-label"]').should("contain", "1 day overdue");
    dueRow().find('[data-cy="recurring-post"]').click();
    cy.contains("Payment recorded").should("exist");
    cy.get('[data-cy="due-row"]').should("not.exist");
    txRows().then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ amount: 10000, category: "EMI & Loans", type: "expense", counterParty: "HDFC Bank" });
      expect(rows[0].recurringId).to.be.a("string");
      expect(rows[0].note).to.contain(`due ${due}`);
      expect(rows[0].transactionDate.slice(0, 10)).to.equal(due);
    });
    recurringRows().then((rows) => {
      expect(rows[0].nextDueDate).to.equal(advanceDue(due, "monthly", 15));
      expect(rows[0].lastPostedFor).to.equal(due);
    });
    cy.get('[data-cy="recurring-row"][data-title="Car EMI"]').should("exist");
  });

  it("lets one payment be recorded with a different amount, without changing the plan", () => {
    seed();
    openRecurringTab();
    dueRow().find('[data-cy="recurring-post-edit"]').click();
    cy.get('[data-cy="post-amount-input"]').clear().type("12500");
    cy.get('[data-cy="post-confirm"]').click();
    cy.contains("Payment recorded").should("exist");
    txRows().then((rows) => expect(rows.map((r) => r.amount)).to.deep.equal([12500]));
    recurringRows().then((rows) => expect(rows[0].amount).to.equal(10000));
  });

  it("skips a due date without recording anything", () => {
    const due = dayOffset(-1);
    seed({ nextDueDate: due });
    openRecurringTab();
    dueRow().find('[data-cy="recurring-skip"]').click();
    cy.contains("Skipped").should("exist");
    txRows().should("have.length", 0);
    recurringRows().then((rows) => {
      expect(rows[0].nextDueDate).to.equal(advanceDue(due, "monthly", 15));
      expect(rows[0].lastPostedFor).to.equal(due);
    });
  });

  it("will not post the same due date twice, even when tapped twice quickly", () => {
    seed({ nextDueDate: dayOffset(-1) });
    openRecurringTab();
    dueRow().find('[data-cy="recurring-post"]').dblclick();
    cy.contains("Payment recorded").should("exist");
    cy.get('[data-cy="due-row"]').should("not.exist");
    txRows().should("have.length", 1);
    recurringRows().then((rows) => expect(rows[0].nextDueDate).to.equal(advanceDue(dayOffset(-1), "monthly", 15)));
  });

  it("counts several missed due dates and posts them one at a time", () => {
    seed({ nextDueDate: dayOffset(-70), anchorDay: Number(dayOffset(-70).slice(8)) });
    openRecurringTab();
    dueRow().find('[data-cy="due-label"]').invoke("text").should("match", /\d+ due in total/);
    dueRow().find('[data-cy="recurring-post"]').click();
    cy.contains("Payment recorded").should("exist");
    txRows().should("have.length", 1);
    dueRow().should("exist"); // the next missed one is waiting
  });

  it("edits and deletes a payment that isn't due", () => {
    seed({ nextDueDate: dayOffset(10), anchorDay: Number(dayOffset(10).slice(8)) });
    openRecurringTab();
    cy.get('[data-cy="recurring-row"][data-title="Car EMI"]').within(() => {
      cy.get('[data-cy="recurring-next"]').should("contain", "Due in 10 days");
      cy.get('[data-cy="recurring-edit"]').click();
    });
    cy.get('[data-cy="recurring-amount-input"]').clear().type("11000");
    cy.get('[data-cy="recurring-save"]').click();
    cy.contains("Recurring payment updated").should("exist");
    recurringRows().then((rows) => expect(rows[0].amount).to.equal(11000));

    // The tab panels sit side by side in one horizontal scroller, so Cypress's own scroll-into-view (which drags the
    // panel sideways to line the button up) leaves it half way between two panels. Click without scrolling.
    cy.get('[data-cy="recurring-row"][data-title="Car EMI"] [data-cy="recurring-delete"]').click({ force: true });
    cy.get('[data-cy="recurring-delete-confirm"]').click();
    cy.contains("Recurring payment deleted").should("exist");
    cy.get('[data-cy="recurring-row"]').should("not.exist");
    recurringRows().then((rows) => {
      expect(rows[0].deleted).to.equal(true); // soft delete, so sync can carry it
      expect(rows[0].deletedAt).to.be.a("number");
    });
  });

  it("stops after the end date", () => {
    const due = dayOffset(-1);
    seed({ nextDueDate: due, endDate: due });
    openRecurringTab();
    dueRow().find('[data-cy="recurring-post"]').click();
    cy.contains("Payment recorded").should("exist");
    recurringRows().then((rows) => expect(rows[0].isActive).to.equal(false));
    cy.get('[data-cy="due-row"]').should("not.exist");
    cy.get('[data-cy="recurring-row"]').should("contain", "Ended");
  });

  it("only reminds: a due payment creates a notification and still records nothing", () => {
    seed({ nextDueDate: dayOffset(-2) });
    cy.visit("/");
    type Found = { title: string; category: string; type: string; priority: string; sourceId?: string };
    const poll = (tries: number): Cypress.Chainable<Found[]> =>
      cy
        .wrap(null)
        .then(() => typedDb.notifications.where("userEmail").equals(user.email).toArray())
        .then((all) => {
          const found = all.filter((n) => n.title === "Payment due: Car EMI") as unknown as Found[];
          if (found.length || tries <= 0) return cy.wrap(found);
          return cy.wait(500).then(() => poll(tries - 1));
        });
    poll(30).then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ category: "finance", type: "reminder", priority: "high" });
      expect(rows[0].sourceId).to.contain("recurring:");
    });
    txRows().should("have.length", 0);
  });
});
