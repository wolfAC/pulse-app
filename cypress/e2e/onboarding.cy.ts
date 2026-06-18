describe("Onboarding Flow", () => {
  const user = {
    name: "Test User",
    email: "onboarding-test@example.com",
    pin: "123456",
    selectedGoals: ["productivity", "health"],
  };

  beforeEach(() => {
    cy.visit("/onboarding");
  });

  it("should complete the full onboarding flow successfully", () => {
    // Step 1: Welcome
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 2: Profile
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 3: Finance
    // Currency is default INR, can be skipped or changed. Let's keep default.
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 4: Goals
    user.selectedGoals.forEach((goalId) => {
      cy.get(`[data-cy="onboarding-goal-${goalId}"]`).click();
    });
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 5: Finish
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Should redirect to dashboard
    cy.url().should("eq", Cypress.config("baseUrl") + "/");
  });

  it("should show validation errors for invalid profile data", () => {
    // Step 1: Welcome
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 2: Profile
    // Trigger name required error: type and clear
    cy.get('[data-cy="onboarding-name-input"]').type("a").clear();
    cy.get('[data-cy="onboarding-name-error"]').should("be.visible");

    // Trigger email required error: type and clear
    cy.get('[data-cy="onboarding-email-input"]').type("x").clear();
    cy.get('[data-cy="onboarding-email-error"]').should("be.visible");

    // Invalid email pattern
    cy.get('[data-cy="onboarding-email-input"]').type("invalid-email");
    cy.get('[data-cy="onboarding-email-error"]').should("contain", "valid email address");

    // PIN too short — type 3 digits (not 6) triggers minLength "6 digits" error
    cy.get('[data-cy="onboarding-pin-input"]').type("123");
    cy.get('[data-cy="onboarding-pin-error"]').should("contain", "6 digits");
  });

  it("should allow navigating back and forth through the flow", () => {
    // Step 1 -> 2
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 2 -> 3
    cy.get('[data-cy="onboarding-back-button"]').click();
    cy.get('[data-cy="onboarding-name-input"]').should("have.value", user.name);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 3 -> 4
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-back-button"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();
  });

  it("should handle optional finance fields and goal selection", () => {
    // Get to Step 3
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.get('[data-cy="onboarding-name-input"]').type(user.name);
    cy.get('[data-cy="onboarding-email-input"]').type(user.email);
    cy.get('[data-cy="onboarding-pin-input"]').type(user.pin);
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 3: Finance
    cy.get('[data-cy="onboarding-income-input"]').type("50000");
    cy.get('[data-cy="onboarding-savings-input"]').type("10000");
    cy.get('[data-cy="onboarding-budget-cat-food"]').click();
    cy.get('[data-cy="onboarding-budget-cat-transport"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 4: Goals
    cy.get('[data-cy="onboarding-goal-productivity"]').click();
    cy.get('[data-cy="onboarding-goal-productivity"]').click(); // Deselect
    cy.get('[data-cy="onboarding-goal-health"]').click();
    cy.get('[data-cy="onboarding-next-button"]').click();

    // Step 5: Finish
    cy.get('[data-cy="onboarding-next-button"]').click();
    cy.url().should("eq", Cypress.config("baseUrl") + "/");
  });
});
