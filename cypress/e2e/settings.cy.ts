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

  it("should keep the email field read-only with a hint to contact support", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('input[id="email"]')
      .should("be.disabled")
      .and("have.value", testUser.email);
    cy.contains("Contact support to change your email").should("be.visible");
  });

  it("should persist the Budget Alerts toggle across reloads", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("label", "Budget Alerts")
      .closest(".justify-between")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "checked")
      .click();

    cy.contains("label", "Budget Alerts")
      .closest(".justify-between")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");

    cy.reload();

    cy.contains("label", "Budget Alerts")
      .closest(".justify-between")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");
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

    // Change Color — the accent picker has one radiogroup per context (All/Work/
    // Personal), each rendering the same preset swatches, so scope to the "Work"
    // group (open by default) rather than a bare `button[title="Violet"]`, which
    // now matches three elements.
    cy.get('[role="radiogroup"][aria-label="Work accent color"] button[title="Violet"]').as(
      "violetSwatch",
    );
    cy.get("@violetSwatch").click();
    cy.get("@violetSwatch").should("have.attr", "aria-checked", "true");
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

    // The app shell's persistent sidebar also renders a "Sign Out" trigger
    // (confirmed via the shared AlertDialog, not the plain Dialog used by
    // the Settings page's own Danger Zone section) — it comes first in DOM
    // order, so this is the one `cy.contains` actually reaches.
    cy.contains("Sign Out").click({ force: true });
    cy.contains("Sign out?").should("be.visible");
    cy.get('[role="alertdialog"]').contains("Sign Out").click({ force: true });
    cy.url().should("include", "/login");
  });
});
