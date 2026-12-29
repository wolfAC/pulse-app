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

    cy.get('[data-cy="settings-name"]').click();
    cy.get('input[id="name"]').clear().type("Updated Name");
    cy.contains("button", "Save name").click();
    cy.contains("Saved").should("be.visible");
    cy.contains("Updated Name").should("be.visible");
  });

  it("should keep the email field read-only with a hint to contact support", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-email"]').should("contain", testUser.email).find("input, button").should("not.exist");
    cy.contains("Contact support to change your email").should("be.visible");
  });

  it("should persist the Budget Alerts toggle across reloads", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "checked")
      .click();

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");

    cy.reload();

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");
  });

  it("should update security PIN", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-pin"]').click();
    cy.get('input[id="newPin"]').type("654321", { force: true });
    cy.get('[data-cy="pin-save"]').click();
    cy.get('input[id="confirmPin"]').type("654321", { force: true });
    cy.get('[data-cy="pin-save"]').click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="confirmPin"]').should("not.exist");
  });

  it("should change appearance settings", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="theme-dark"]').click().should("have.attr", "aria-checked", "true");

    cy.get('[data-cy="settings-currency"]').click();
    cy.contains('[role="option"]', "US Dollar").click();

    // One radiogroup per context (All/Work/Personal), each with the same swatches.
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[role="radiogroup"][aria-label="Work accent color"] button[title="Violet"]').as("violetSwatch");
    cy.get("@violetSwatch").click();
    cy.get("@violetSwatch").should("have.attr", "aria-checked", "true");
  });

  it("should handle data export/import", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-data"]').click();
    cy.get('[data-cy="settings-export"]').click();
    // Note: Cypress can't easily verify file downloads, but we can check if the click happened

    // Test Import Error (passing wrong file type or content)
    // This is tricky with file inputs in Cypress, typically requires cy.get('input').attachFile()
    // For now we verify the button is visible
    cy.get('[data-cy="settings-import"]').should("be.visible");
  });

  it("should sign out of the application", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-sign-out"]').click();
    cy.contains("Sign out?").should("be.visible");
    cy.get('[role="alertdialog"]').contains("button", "Sign out").click();
    cy.url().should("include", "/login");
  });

  it("should tint the background and keep it after reload", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");
    cy.get('[data-cy="settings-background"]').click();

    cy.get('[data-cy="background-tint-default"]').should("have.attr", "aria-checked", "true");
    cy.get('[data-cy="background-tint-sand"]').click().should("have.attr", "aria-checked", "true");
    cy.get('[data-cy="background-tint-default"]').should("have.attr", "aria-checked", "false");

    // The tint's hue (Sand = 75) and strength drive --background.
    cy.document().its("documentElement.style").invoke("getPropertyValue", "--bg-hue").should("eq", "75");
    cy.document().its("documentElement.style").invoke("getPropertyValue", "--bg-chroma-light").should("not.eq", "0");

    cy.reload();
    cy.get('[data-cy="settings-background"]').click();

    cy.get('[data-cy="background-tint-sand"]').should("have.attr", "aria-checked", "true");
    cy.document().its("documentElement.style").invoke("getPropertyValue", "--bg-hue").should("eq", "75");
  });

  it("should switch to AMOLED black in dark mode", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");
    cy.get('[data-cy="settings-background"]').click();

    cy.get('[data-cy="background-tint-amoled"]').click().should("have.attr", "aria-checked", "true");
    // globals.css keys the true-black override off this attribute + .dark.
    cy.get("html").should("have.attr", "data-bg-tint", "amoled");
    cy.get("html").then(($html) => {
      if ($html.hasClass("dark")) {
        cy.get("body")
          .invoke("css", "background-color")
          .should("match", /^(rgb\(0, 0, 0\)|(ok)?(lch|lab)\(0 0 0\))$/);
      }
    });
  });

  it("should tint the logo's lower half with the primary colour", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    const half = (index: number) => cy.get('[data-cy="sidebar-logo"] svg path').eq(index);
    half(0).should("have.attr", "fill").and("contain", "--brand-glyph");
    half(1).should("have.attr", "fill").and("contain", "--brand-accent");

    // --brand-accent follows --brand, which theme.tsx sets on <html>.
    half(1)
      .invoke("css", "fill")
      .then((before) => {
        cy.document().then((doc) =>
          doc.documentElement.style.setProperty("--brand", "oklch(0.7 0.15 150)"),
        );
        half(1).invoke("css", "fill").should("not.eq", before);
      });
  });

  it("should show the app version and the update and cache controls", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="app-version"]').scrollIntoView().invoke("text").should("match", /^v\d+\.\d+\.\d+/);
    cy.get('[data-cy="check-update-button"]').should("be.visible");
    cy.get('[data-cy="clear-cache-button"]').should("be.visible");
  });

  it("should report the result when checking for updates", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="check-update-button"]').scrollIntoView().click();
    // The test build has no service worker or desktop updater, so it reports
    // that updates aren't managed; a real build says "up to date" or offers one.
    cy.contains(/Updates aren't managed here|You're up to date|is ready/).should("be.visible");
  });

  it("should ask for confirmation before clearing the cache and keep data on cancel", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="clear-cache-button"]').scrollIntoView().click();
    cy.contains("Clear the cache?").should("be.visible");
    cy.contains("Your data stays.").should("be.visible");
    cy.contains("button", "Leave it").click();
    cy.contains("Clear the cache?").should("not.exist");
    cy.get('[data-cy="settings-name"]').closest(".border-b").should("contain", testUser.name);
  });
});
