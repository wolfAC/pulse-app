import { clearIDB, clearSession } from "../support/constants";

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
    // Delete all app storage so no user data or session bleeds between tests
    clearIDB();
  });

  function createUser(user: typeof testUser) {
    cy.visit("/onboarding");

    // Step 1: Profile
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 2: Finance
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 3: Goals
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 4: Finish — triggers setManualSession and navigates to /
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Wait for onboarding to complete and redirect to dashboard
    cy.url().should("eq", Cypress.config().baseUrl + "/");

    // Clear the auth session written during onboarding so /login is accessible
    clearSession();
  }

  it("should log in successfully with valid credentials", () => {
    createUser(testUser);

    // Email is pre-filled from the registered user — typing would append; just verify
    cy.get('[data-cy="login-email-input"]').should("have.value", testUser.email);
    cy.get('[data-cy="login-pin-input"]').type(testUser.pin);
    cy.get('[data-cy="login-submit-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("should show error for invalid email format", () => {
    cy.get('[data-cy="login-email-input"]').clear().type("invalid-email");
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-email-error"]').should(
      "contain",
      "Please enter a valid email address",
    );
  });

  it("should show error for incorrect PIN length", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').should("have.value", testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("123");

    // Submit button disabled when pin.length < 6
    cy.get('[data-cy="login-submit-button"]').should("be.disabled");
  });

  it("should show error for incorrect PIN", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').should("have.value", testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("000000");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-pin-error"]').should("contain", "Incorrect PIN");
  });

  it("should show error for non-existent user", () => {
    cy.get('[data-cy="login-email-input"]').clear().type("nobody@example.com");
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-email-error"]').should(
      "contain",
      "No account found for this email",
    );
  });

  it("should handle account selection when multiple users exist", () => {
    createUser(testUser);
    createUser(secondUser);

    // With 2 users, a select dropdown replaces the email input
    cy.get('[data-cy="login-email-select"]').should("be.visible");
    cy.get('[data-cy="login-email-select"]').select(secondUser.email);

    cy.get('[data-cy="login-pin-input"]').type(secondUser.pin);
    cy.get('[data-cy="login-submit-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("should show error for empty email", () => {
    // Email input starts empty with no users — submit with only PIN filled
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-email-error"]').should(
      "contain",
      "Please enter your email",
    );
  });

  it("should accept uppercase email as valid format (case-insensitive lookup)", () => {
    // No registered users — email input is empty and editable
    cy.get('[data-cy="login-email-input"]').type("NOBODY@EXAMPLE.COM");
    cy.get('[data-cy="login-pin-input"]').type("123456");
    cy.get('[data-cy="login-submit-button"]').click();

    // Proves uppercase passes format validation and reaches the lookup step
    cy.get('[data-cy="login-email-error"]').should(
      "contain",
      "No account found for this email",
    );
  });

  it("should show 'Signed in as' label when a known user email is entered", () => {
    createUser(testUser);

    // The email is pre-filled; the "Signed in as" hint should appear
    cy.contains("Signed in as").should("be.visible");
    cy.contains(testUser.name).should("be.visible");
  });

  it("should clear PIN error when a new PIN is typed", () => {
    createUser(testUser);

    cy.get('[data-cy="login-email-input"]').should("have.value", testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("000000");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-pin-error"]').should("be.visible");

    // Type a new PIN — error should disappear immediately
    cy.get('[data-cy="login-pin-input"]').type("1");
    cy.get('[data-cy="login-pin-error"]').should("not.exist");
  });

  it("should redirect to dashboard when already authenticated", () => {
    createUser(testUser);

    // Log in first
    cy.get('[data-cy="login-email-input"]').should("have.value", testUser.email);
    cy.get('[data-cy="login-pin-input"]').type(testUser.pin);
    cy.get('[data-cy="login-submit-button"]').click();
    cy.url().should("eq", Cypress.config().baseUrl + "/");

    // Revisit /login — should redirect back to dashboard immediately
    cy.visit("/login");
    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("should show error for incorrect PIN via account select dropdown", () => {
    createUser(testUser);
    createUser(secondUser);

    cy.get('[data-cy="login-email-select"]').should("be.visible");
    cy.get('[data-cy="login-email-select"]').select(testUser.email);
    cy.get('[data-cy="login-pin-input"]').type("000000");
    cy.get('[data-cy="login-submit-button"]').click();

    cy.get('[data-cy="login-pin-error"]').should("contain", "Incorrect PIN");
  });

  // The page asks Firebase for a pending Google redirect when it opens. With none pending
  // that must stay silent; it used to report auth/argument-error on every visit.
  it("should open without a Google sign-in error", () => {
    cy.visit("/login", {
      onBeforeLoad(win) {
        cy.spy(win.console, "error").as("consoleError");
      },
    });
    cy.contains("button", "Sign in with Google").should("be.visible");
    // The answer arrives a moment after the page has rendered.
    cy.wait(2000);
    cy.contains("Google sign-in failed").should("not.exist");
    cy.get("@consoleError").should("not.be.calledWithMatch", "Google redirect sign-in error");
  });

  it("should navigate to onboarding when 'Register' is clicked", () => {
    cy.contains("Register").click();
    cy.url().should("include", "/onboarding");
  });
});
