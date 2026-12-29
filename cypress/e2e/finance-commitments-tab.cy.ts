import { typedDb } from "../../src/db/dexie";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "merged-tab@example.com", name: "Merged Tab", pin: "123456" };

const openCommitments = () => {
  cy.visit("/finance");
  cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Commitments").click();
  cy.get('[data-cy="recurring-section"]', { timeout: 10000 }).should("exist");
};

describe("Savings and commitments on one tab", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("has a single Commitments tab and no separate Savings tab", () => {
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).within(() => {
      cy.contains("Commitments").should("exist");
      cy.contains("Savings").should("not.exist");
      cy.contains("Budgets").should("exist");
      cy.contains("Transactions").should("exist");
      cy.contains("Analytics").should("exist");
    });
  });

  it("lists savings goals on Budgets and commitments on their own tab", () => {
    const now = Date.now();
    cy.wrap(null).then(() =>
      typedDb.savingsGoals.add({
        id: "goal-1", userEmail: user.email, title: "Emergency Fund", normalizedTitle: "emergency fund", targetAmount: 50000, currentAmount: 5000,
        createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
      }),
    );
    cy.visit("/finance");
    cy.get('[data-cy="savings-section"]', { timeout: 15000 }).should("contain", "Emergency Fund");
    openCommitments();
    cy.get('[data-cy="savings-section"]').should("not.exist");
    cy.get('[data-cy="upcoming-section"]').should("exist");
  });

  it("shows the empty states for savings, commitments and money owed", () => {
    cy.visit("/finance");
    cy.contains("No savings goals yet", { timeout: 15000 }).should("exist");
    openCommitments();
    cy.contains("No recurring payments or loans yet").should("exist");
    cy.contains("No money owed yet").should("exist");
  });

  it("opens Recurring payment and Loan as one pop-up with a switch between them", () => {
    cy.viewport(1280, 800);
    openCommitments();
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="recurring-add"]').click();
    cy.get('[data-cy="recurring-dialog"]').should("be.visible");
    cy.get('[data-cy="commitment-tab-loan"]').click();
    cy.get('[data-cy="loan-dialog"]').should("be.visible");
    cy.get('[data-cy="commitment-tab-recurring"]').click();
    cy.get('[data-cy="recurring-dialog"]').should("be.visible");
  });

  it("offers a recurring payment and a loan from one Add button", () => {
    cy.viewport(390, 844);
    openCommitments();
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="recurring-add"]').should("be.visible");
    cy.get('[data-cy="loan-add"]').should("be.visible").click();
    cy.get('[data-cy="loan-dialog"]').should("be.visible");
    cy.get("body").type("{esc}");
  });

  it("asks what to add, and goes to the right place", () => {
    openCommitments();
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="add-chooser"]').should("contain", "Add what?");
    cy.get('[data-cy="add-choose-recurring"]').click();
    cy.get('[data-cy="recurring-dialog"]').should("be.visible");
    cy.get("body").type("{esc}");
    cy.get('[data-cy="recurring-dialog"]').should("not.exist");

    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="add-choose-savings"]').click();
    cy.url().should("include", "/finance/savings/add");
    cy.get('input[placeholder="Emergency Fund"]', { timeout: 10000 }).should("exist");
  });

  it("also has an add button on the savings section itself", () => {
    cy.visit("/finance");
    cy.get('[data-cy="savings-add"]', { timeout: 15000 }).click();
    cy.url().should("include", "/finance/savings/add");
  });

  it("keeps the other tabs' add buttons going straight to their forms", () => {
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').click();
    cy.url().should("include", "/finance/transaction/add");
  });
});
