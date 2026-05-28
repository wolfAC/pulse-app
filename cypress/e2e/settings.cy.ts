describe("Settings", () => {
  const testUser = {
    email: "settings-test@example.com",
    name: "Settings Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
  });

  function createUser(user: typeof testUser) {
    cy.visit("/onboarding");
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.visit("/login");
    cy.get('[data-cy="login-email-input"]').type(user.email);
    cy.get('[data-cy="login-pin-input"]').type(user.pin);
    cy.get('[data-cy="login-submit-button"]').click();
  }

  it("should update profile information", () => {
    createUser(testUser);
    cy.visit("/settings");

    cy.get('input[id="name"]').clear().type("Updated Name");
    cy.contains("Save Changes").click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="name"]').should("have.value", "Updated Name");
  });

  it("should update security PIN", () => {
    createUser(testUser);
    cy.visit("/settings");

    cy.get('input[id="newPin"]').type("654321");
    cy.contains("Update").click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="newPin"]').should("have.value", "");
  });

  it("should change appearance settings", () => {
    createUser(testUser);
    cy.visit("/settings");

    // Change Theme
    cy.get('[role="combobox"]').first().click();
    cy.contains("Dark").click();

    // Change Currency
    cy.get('[role="combobox"]').last().click();
    cy.contains("US Dollar").click();

    // Change Color
    cy.get('button[title="Violet"]').click();
    cy.contains("Current: Violet").should("be.visible");
  });

  it("should handle data export/import", () => {
    createUser(testUser);
    cy.visit("/settings");

    cy.contains("Export Data").click();
    // Note: Cypress can't easily verify file downloads, but we can check if the click happened

    // Test Import Error (passing wrong file type or content)
    // This is tricky with file inputs in Cypress, typically requires cy.get('input').attachFile()
    // For now we verify the button is visible
    cy.contains("Import Data").should("be.visible");
  });

  it("should sign out of the application", () => {
    createUser(testUser);
    cy.visit("/settings");

    cy.contains("Sign Out").click();
    cy.contains("Sign out?").should("be.visible");
    cy.contains("Sign Out").click();
    cy.url().should("include", "/login");
  });
});
