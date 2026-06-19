import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Settings", () => {
  const testUser = {
    email: "settings-test@example.com",
    name: "Settings Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should update profile information", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('input[id="name"]').clear().type("Updated Name");
    cy.contains("Save Changes").click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="name"]').should("have.value", "Updated Name");
  });

  it("should update security PIN", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('input[id="newPin"]').type("654321");
    cy.get('input[id="confirmPin"]').type("654321");
    cy.contains("Update PIN").click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="newPin"]').should("have.value", "");
  });

  it("should change appearance settings", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    // Change Theme — scope option click to portal so pointer-events:none on body is bypassed
    cy.get('[role="combobox"]').first().click();
    cy.get('[data-radix-popper-content-wrapper]').should('be.visible').contains("Dark").click();

    // Change Currency
    cy.get('[role="combobox"]').last().click();
    cy.get('[data-radix-popper-content-wrapper]').should('be.visible').contains("US Dollar").click();

    // Change Color
    cy.get('button[title="Violet"]').click();
    cy.contains("Current: Violet").should("exist");
  });

  it("should handle data export/import", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("Export Data").click();
    // Note: Cypress can't easily verify file downloads, but we can check if the click happened

    // Test Import Error (passing wrong file type or content)
    // This is tricky with file inputs in Cypress, typically requires cy.get('input').attachFile()
    // For now we verify the button is visible
    cy.contains("Import Data").should("be.visible");
  });

  it("should sign out of the application", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("Sign Out").click({ force: true });
    cy.contains("Sign out?").should("be.visible");
    cy.get('[role="dialog"]').contains("Sign Out").click({ force: true });
    cy.url().should("include", "/login");
  });
});
