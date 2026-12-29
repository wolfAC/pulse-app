// Every pop-up has an address (?pop=…): Back closes it and stays on the page, and a reload keeps it open.
import { clearIDB, createAndLoginUser, patchPrefs, putRecord } from "../support/constants";

const user = { email: "pops@example.com", name: "Pop Tester", pin: "123456" };
const dialog = '[role="dialog"][data-state="open"]';

function closesWithBack(path: string) {
  cy.get(dialog).should("be.visible");
  cy.location("search").should("contain", "pop=");
  cy.go("back");
  cy.get(dialog).should("not.exist");
  cy.location("pathname").should("eq", path);
  cy.location("search").should("not.contain", "pop=");
}

describe("Pop-ups and Back", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    createAndLoginUser(user);
  });

  it("closes the menu, search and the settings pop-ups, and stays on the page", () => {
    cy.viewport(390, 844);
    cy.visit("/settings");
    cy.get('[data-cy="open-menu"]').click();
    closesWithBack("/settings");
    cy.viewport(1280, 850);
    ["settings-name", "settings-colour", "settings-nav-order", "settings-pin", "settings-data"].forEach((row) => {
      cy.get(`[data-cy="${row}"]`).click();
      closesWithBack("/settings");
    });
    cy.get('[data-cy="global-search-trigger"]').filter(":visible").first().click();
    closesWithBack("/settings");
  });

  it("goes from the menu to a page without leaving the menu or the old page in the history", () => {
    cy.viewport(390, 844);
    cy.visit("/goals");
    cy.window().its("history.length").then((before) => {
      cy.get('[data-cy="open-menu"]').click();
      cy.get('[data-cy="area-menu"] a[href="/habits"]').click();
      cy.location("pathname").should("eq", "/habits");
      cy.location("search").should("eq", "");
      cy.get(dialog).should("not.exist");
      cy.window().its("history.length").should("be.at.most", Number(before) + 1);
    });
  });

  it("keeps a payment's details over a reload, and Back from its edit page returns to the list", () => {
    const now = Date.now();
    putRecord("PulseFinanceDB", "transactions", {
      id: "t1", userId: user.email, userEmail: user.email, type: "expense", amount: 450, category: "Food & Dining", title: "Lunch", description: "Lunch",
      counterParty: "Lunch", paymentMethod: "upi", source: "manual", context: "personal", transactionDate: new Date(now).toISOString(), createdAt: now, updatedAt: now,
    });
    cy.visit("/finance?tab=transactions");
    cy.contains("Lunch").click();
    cy.location("search").should("contain", "pop=transaction%3At1");
    cy.reload();
    cy.get(dialog).should("contain", "Lunch");
    cy.get('[data-cy="transaction-edit-button"]').click();
    cy.location("pathname").should("eq", "/finance/transaction/edit/t1");
    cy.go("back");
    cy.location("pathname").should("eq", "/finance");

    cy.location("search").should("not.contain", "pop=");
    cy.get(dialog).should("not.exist");
    cy.contains("Lunch").click();
    cy.get('[data-cy="transaction-delete-button"]').click();
    cy.get('[role="alertdialog"]').should("be.visible");
    cy.go("back");
    cy.get('[role="alertdialog"]').should("not.exist");
    cy.location("pathname").should("eq", "/finance");
    cy.contains("Lunch").should("be.visible");
  });

  it("does not open a delete question from a link", () => {
    cy.visit("/finance?tab=transactions&pop=delete-transaction%3At1");
    cy.contains("h1", "Finance").should("exist");
    cy.wait(800);
    cy.get('[role="alertdialog"]').should("not.exist");
  });

  it("moves colours of earlier versions to the new palette", () => {
    patchPrefs({ primaryColor: "oklch(0.60 0.2 220)" });
    cy.visit("/settings");
    cy.get("html").should(($html) => expect($html[0].style.getPropertyValue("--pair-top")).to.equal("#0b5f7e"));
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[aria-label="Colours"] [aria-checked="true"]').should("have.attr", "aria-label", "Ocean");
  });

  it("closes the filter with its animation from the button and from Back, and leaves nothing behind", () => {
    cy.visit("/finance");
    cy.get('[data-cy="finance-filter-button"]', { timeout: 30000 }).should("be.visible");
    // Counts the copies that play the closing: they are gone too soon to look for them.
    cy.window().then((win) => {
      const w = win as unknown as { closings: number };
      w.closings = 0;
      new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((n) => {
        if (n.nodeType === 1 && n.isConnected && (n as Element).matches(".plate-pop[inert]")) w.closings += 1;
      }))).observe(win.document, { childList: true, subtree: true });
    });
    const open = () => cy.get('[data-cy="finance-filter-button"]').click();
    open();
    cy.get('[data-cy="finance-filter-done"]').click();
    cy.get(".plate-pop").should("not.exist");
    cy.window().its("closings").should("equal", 1);
    open();
    cy.get('[data-cy="finance-filter"]').should("be.visible");
    cy.go("back");
    cy.get(".plate-pop").should("not.exist");
    cy.window().its("closings").should("equal", 2);
  });
});
