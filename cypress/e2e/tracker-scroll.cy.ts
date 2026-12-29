import { typedDb } from "../../src/db/dexie";
import { clearIDB, createAndLoginUser } from "../support/constants";

/** The month's figures scroll with the list; the filters stay within reach in the tab row. */
const user = { email: "tracker-scroll@example.com", name: "Tracker Scroll", pin: "123456" };

describe("Trackers: filters stay, the summary strip scrolls", () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    clearIDB();
    createAndLoginUser(user);
  });

  // Finance has one scrolling page under its plates; the filters are in a pop-up behind the tab row's button.
  for (const tab of ["Transactions", "Budgets"]) {
    it(`Finance: ${tab}`, () => {
      const now = Date.now();
      cy.wrap(null).then(() =>
        typedDb.transactions.add({
          id: "scroll-tx", userEmail: user.email, amount: 100, type: "expense", category: "Shopping", transactionDate: new Date(now).toISOString(),
          createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1, syncStatus: "pending",
        }),
      );
      cy.visit("/finance");
      cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains(tab).click();
      cy.get('[data-cy="summary-strip"]', { timeout: 15000 }).should(($strip) => {
        expect($strip[0].closest(".plate-body"), "the figures scroll with the page").to.not.equal(null);
      });
      cy.get('[data-cy="finance-filter-button"]').should("be.visible");
    });
  }
});
