import { typedDb } from "../../src/db/dexie";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "merged-tab@example.com", name: "Merged Tab", pin: "123456" };

const openCommitments = () => {
  cy.visit("/finance");
  cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Commitments").click();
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
    cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).within(() => {
      cy.contains("Commitments").should("exist");
      cy.contains("Savings").should("not.exist");
      cy.contains("Budgets").should("exist");
      cy.contains("Transactions").should("exist");
      cy.contains("Analytics").should("exist");
    });
  });

  it("shows the savings goals first, then the commitments, on one page", () => {
    const now = Date.now();
    cy.wrap(null).then(() =>
      typedDb.savingsGoals.add({
        id: "goal-1", userEmail: user.email, title: "Emergency Fund", normalizedTitle: "emergency fund", targetAmount: 50000, currentAmount: 5000,
        createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
      }),
    );
    openCommitments();
    cy.contains("h3", "Emergency Fund").should("exist");
    cy.get('[data-cy="savings-section"]').then(($savings) => {
      cy.get('[data-cy="upcoming-section"]').then(($commitments) => {
        // the savings section comes before the commitments in the page
        expect($savings[0].compareDocumentPosition($commitments[0]) & Node.DOCUMENT_POSITION_FOLLOWING).to.be.greaterThan(0);
      });
    });
    // one scrolling page, not two stacked scroll areas
    cy.get('[data-cy="savings-section"]').parents().filter((_, el) => getComputedStyle(el).overflowY === "auto" && el.scrollHeight > el.clientHeight - 1).should("have.length.lessThan", 2);
  });

  it("shows the empty state for savings and the commitments empty state together", () => {
    openCommitments();
    cy.contains("No savings goals yet").should("exist");
    cy.contains("No recurring payments or loans yet").should("exist");
  });

  it("opens Recurring payment and Loan as one full page with a switch between them", () => {
    cy.viewport(1280, 800);
    openCommitments();
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="recurring-add"]').click();
    // A page inside the app (top bar and sidebar stay), not a modal.
    cy.get('#app-content [data-cy="recurring-dialog"]').should("be.visible");
    cy.get('[data-cy="commitment-tab-loan"]').click();
    cy.get('[data-cy="loan-dialog"]').should("be.visible");
    cy.get('[data-cy="commitment-tab-recurring"]').click();
    cy.get('[data-cy="recurring-dialog"]').should("be.visible");
  });

  it("keeps loans and recurring payments in one section, with one Add button in its header that offers both", () => {
    cy.viewport(390, 844);
    openCommitments();
    // the Add button sits in the section's own header row, to the right and before the chevron
    cy.get('[data-cy="acc-trigger-recurring"]').then(($row) => {
      const row = $row[0].getBoundingClientRect();
      cy.get('[data-cy="commitments-add"]').then(($a) => {
        const btn = $a[0].getBoundingClientRect();
        expect(Math.abs((row.top + row.bottom) / 2 - (btn.top + btn.bottom) / 2), "same row").to.be.lessThan(8);
        expect(btn.left, "right half of the row").to.be.greaterThan(row.left + row.width / 2);
        expect(btn.right, "before the chevron").to.be.at.most(row.right - 20);
      });
    });
    // the menu holds both choices
    cy.get('[data-cy="commitments-add"]').click();
    cy.get('[data-cy="recurring-add"]').should("be.visible");
    cy.get('[data-cy="loan-add"]').should("be.visible").click();
    cy.get('[data-cy="loan-dialog"]').should("be.visible");
    cy.get("body").type("{esc}");
  });

  it("starts with every section closed, and opens one at a time", () => {
    cy.viewport(390, 844);
    openCommitments();
    cy.get('[data-cy^="acc-trigger-"]').each(($t) => expect($t).to.have.attr("aria-expanded", "false"));
    cy.get('[data-cy="acc-trigger-savings"]').click().should("have.attr", "aria-expanded", "true");
    cy.get('[data-cy="acc-trigger-debts"]').click().should("have.attr", "aria-expanded", "true");
    cy.get('[data-cy="acc-trigger-savings"]').should("have.attr", "aria-expanded", "false");
    // tapping the open one closes it again
    cy.get('[data-cy="acc-trigger-debts"]').click().should("have.attr", "aria-expanded", "false");
  });

  it("asks what to add, and goes to the right place", () => {
    openCommitments();
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('[data-cy="add-chooser"]').should("contain", "What do you want to add?");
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
    openCommitments();
    cy.get('[data-cy="savings-add"]').click();
    cy.url().should("include", "/finance/savings/add");
  });

  it("keeps the other tabs' add buttons going straight to their forms", () => {
    cy.visit("/finance");
    cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').click();
    cy.url().should("include", "/finance/transaction/add");
  });
});
