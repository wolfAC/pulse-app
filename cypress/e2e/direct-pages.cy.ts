// Add and edit pages opened by their address: their area is behind them, and they end on it, not on what came before.
import { typedDb } from "../../src/db/dexie";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "direct@example.com", name: "Direct Tester", pin: "123456" };
const CLOSE = '[data-cy="dialog-close-button"]';

const PAGES: [page: string, area: string, tab?: string][] = [
  ["/goals/add", "Goals"],
  ["/habits/add", "Habits"],
  ["/learning/add", "Learning"],
  ["/events/add", "Events"],
  ["/performance/add", "Work"],
  ["/health/vital/add", "Health"],
  ["/health/workout/add", "Health", "workouts"],
  ["/health/medicine/add", "Health", "medicines"],
  ["/finance/transaction/add", "Finance", "transactions"],
  ["/finance/budget/add", "Finance"],
  ["/finance/savings/add", "Finance"],
  ["/finance/recurring/add", "Finance", "recurring"],
  ["/finance/loan/add", "Finance", "recurring"],
  ["/finance/debt/lent/add", "Finance", "recurring"],
  ["/finance/debt/borrowed/add", "Finance", "recurring"],
  ["/finance/import", "Finance", "transactions"],
];

const shouldEndOn = (page: string, tab?: string) => {
  cy.location("pathname", { timeout: 10000 }).should("eq", `/${page.split("/")[1]}`);
  cy.location("search").should("eq", tab ? `?tab=${tab}` : "");
  cy.get('[role="dialog"]').should("not.exist");
};

describe("Add and edit pages opened by their address", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    createAndLoginUser(user);
  });

  it("each add page has its area behind it and closes onto it", () => {
    PAGES.forEach(([page, area, tab]) => {
      cy.visit(page);
      cy.get(CLOSE, { timeout: 30000 }).should("be.visible");
      cy.get("h1").should("contain.text", area);
      cy.get(CLOSE).click();
      shouldEndOn(page, tab);
    });
  });

  it("a new expense ends on Transactions, and its edit page deletes and ends there too", () => {
    cy.visit("/finance/transaction/add");
    cy.get('[data-cy="currency-amount-input"]', { timeout: 30000 }).type("40");
    cy.get('[data-cy="transaction-category-select"]').click();
    cy.get('[role="option"]').contains("Shopping").click();
    cy.get('[role="option"]').should("not.exist");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();
    shouldEndOn("/finance", "transactions");
    cy.contains("Shopping").should("be.visible");

    cy.wrap(null)
      .then(() => typedDb.transactions.toArray())
      .then(([saved]) => cy.visit(`/finance/transaction/edit/${saved.id}`));
    cy.get('[data-cy="currency-amount-input"]', { timeout: 30000 }).should("have.value", "40").clear().type("55");
    cy.get('button[form="finance-transaction-form"]').should("not.be.disabled").click();
    shouldEndOn("/finance", "transactions");
    cy.wrap(null)
      .then(() => typedDb.transactions.toArray())
      .should((rows) => expect(rows[0].amount).to.equal(55));
  });

  it("a goal that no longer exists ends on Goals", () => {
    cy.visit("/goals/edit/gone");
    cy.contains("Goal not found", { timeout: 30000 }).should("exist");
    shouldEndOn("/goals");
  });

  it("a choice made in the finance chooser takes its place and ends on Commitments", () => {
    cy.visit("/finance/add");
    cy.get('[data-cy="add-choose-recurring"]', { timeout: 30000 }).click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/finance/recurring/add");
    cy.get('[data-cy="recurring-dialog"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="add-chooser"]').should("not.exist");
    cy.get(CLOSE).click();
    shouldEndOn("/finance", "recurring");
  });

  it("opened from inside the app, it goes back to where it was opened", () => {
    cy.get('[data-cy="home-add-button"]', { timeout: 30000 }).click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/finance/transaction/add");
    cy.get(CLOSE, { timeout: 15000 }).click();
    cy.location("pathname").should("eq", "/");

    cy.visit("/goals/add");
    cy.get(CLOSE, { timeout: 30000 }).click();
    shouldEndOn("/goals");
    // Again from the area itself, twice: the page before is the area
    [1, 2].forEach(() => {
      cy.get('[data-cy="goals-add-button"]').click();
      cy.location("pathname", { timeout: 15000 }).should("eq", "/goals/add");
      cy.get(CLOSE, { timeout: 15000 }).click();
      shouldEndOn("/goals");
    });
  });

  it("a savings goal opened by address shows what was saved", () => {
    const at = { userEmail: user.email, createdAt: Date.now(), updatedAt: Date.now(), deleted: false, sourceDevice: "test", syncVersion: 1 };
    cy.wrap(null).then(() => typedDb.savingsGoals.put({ ...at, id: "goa", title: "Goa trip", targetAmount: 60000, currentAmount: 42000, currency: "INR", icon: "Target" }));
    cy.visit("/finance/savings/edit/goa");
    cy.get('[data-slot="big-input"]', { timeout: 30000 }).should("have.value", "Goa trip");
  });
});
