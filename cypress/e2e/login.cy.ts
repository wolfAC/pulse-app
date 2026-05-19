/// <reference types="cypress" />

describe("Login Screen", () => {
  const testUser = {
    email: "test@example.com",
    name: "Test User",
    pin: "123456",
  };

  const secondUser = {
    email: "second@example.com",
    name: "Second User",
    pin: "654321",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
  });

  function createUser(user: typeof testUser) {
    cy.visit("/onboarding");

    // Step 1: Welcome
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 2: Profile
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 3: Finance
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 4: Goals
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 5: Finish
    cy.get('[data-cy="onboarding-next-button"]').click();

    cy.visit("/login");
  }

  it("should log in successfully with valid credentials", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').type(testUser.email);
    cy.get('[data-cy="login-pin-input"]').type(testUser.pin);
    cy.get('[data-cy="login-submit-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/");
    cy.contains("Welcome").should("be.visible");
  });

  it("should show error for invalid email format", () => {
    cy.get('[data-cy="login-email-input"]').type("invalid-email");
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    // Since the component handles email errors via state but doesn't have a data-cy for email error
    // in the provided code (only pin error has one), I should check if I need to add one.
    // Looking at login.tsx: line 52: newErrors.email = "Please enter a valid email address";
    // But it's not rendered with a data-cy. I'll use contains.
    cy.contains("Please enter a valid email address").should("be.visible");
  });

  it("should show error for incorrect PIN length", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').type(testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("123");

    // Submit button should be disabled if pin.length < 6
    cy.get('[data-cy="login-submit-button"]').should("be.disabled");
  });

  it("should show error for incorrect PIN", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').type(testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("000000");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-pin-error"]').should("contain", "Incorrect PIN");
  });

  it("should show error for non-existent user", () => {
    cy.get('[data-cy="login-email-input"]').type("nobody@example.com");
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.contains("No account found for this email").should("be.visible");
  });

  it("should handle account selection when multiple users exist", () => {
    createUser(testUser);
    createUser(secondUser);

    // The component should now show the select dropdown instead of input
    cy.get('[data-cy="login-email-select"]').should("be.visible");
    cy.get('[data-cy="login-email-select"]').select(secondUser.email);

    cy.get('[data-cy="login-pin-input"]').type(secondUser.pin);
    cy.get('[data-cy="login-submit-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("should navigate to onboarding when 'Create one' is clicked", () => {
    cy.contains("Create one").click();
    cy.url().should("include", "/onboarding");
  });
});
