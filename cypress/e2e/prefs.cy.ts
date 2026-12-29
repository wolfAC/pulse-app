import { clearIDB, createAndLoginUser } from "../support/constants";

// Device prefs live in prefsRepo (IndexedDB) and the session in the persisted query cache.
describe("Prefs & session persistence", () => {
  const testUser = {
    email: "prefs-test@example.com",
    name: "Prefs Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("keeps currency and primary color across a reload", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-currency"]').click();
    cy.contains('[role="option"]', "US Dollar").click();
    const plum = '[role="radiogroup"][aria-label="Colours"] button[title="Plum"]';
    cy.get('[data-cy="settings-colour"]').click();
    cy.get(plum).click().should("have.attr", "aria-checked", "true");

    cy.reload();

    cy.url().should("include", "/settings");
    cy.get('[data-cy="settings-currency"]').should("contain.text", "US Dollar");
    // The pop-up has an address, so it is still open after the reload.
    cy.get(plum).should("have.attr", "aria-checked", "true");
  });

  it("keeps the local session across a reload", () => {
    createAndLoginUser(testUser);
    cy.reload();
    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("clears the session on sign out", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-sign-out"]').click();
    cy.get('[role="alertdialog"]').contains("button", "Sign out").click();
    cy.url().should("include", "/login");

    cy.visit("/");
    cy.url().should("include", "/login");
  });
});
