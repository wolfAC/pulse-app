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

    cy.get('[role="combobox"]').last().click();
    cy.get("[data-radix-popper-content-wrapper]").should("be.visible").contains("US Dollar").click();
    cy.get('button[title="Violet"]').click();
    cy.contains("Current: Violet").should("exist");

    cy.reload();

    cy.url().should("include", "/settings");
    cy.contains("Current: Violet").should("exist");
    cy.get('[role="combobox"]').last().should("contain.text", "US Dollar");
  });

  it("keeps the local session across a reload", () => {
    createAndLoginUser(testUser);
    cy.reload();
    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("clears the session on sign out", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("Sign Out").click({ force: true });
    cy.get('[role="dialog"]').contains("Sign Out").click({ force: true });
    cy.url().should("include", "/login");

    cy.visit("/");
    cy.url().should("include", "/login");
  });
});
