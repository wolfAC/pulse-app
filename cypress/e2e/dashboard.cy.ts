describe("Dashboard", () => {
  const testUser = {
    email: "dash-test@example.com",
    name: "Dashboard Tester",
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

  it("should render all dashboard cards", () => {
    createUser(testUser);
    cy.visit("/");

    cy.contains("Dashboard").should("be.visible");
    cy.contains("Track your productivity, health, and goals all in one place.").should("be.visible");

    // Verify presence of key components
    cy.get('[data-cy="productivity-score-card"]').should("be.visible");
    cy.get('[data-cy="goals-progress-card"]').should("be.visible");
    cy.get('[data-cy="health-summary-card"]').should("be.visible");
    cy.get('[data-cy="weekly-activity-chart"]').should("be.visible");
    cy.get('[data-cy="finance-score-card"]').should("be.visible");
    cy.get('[data-cy="spending-trend-chart"]').should("be.visible");
  });

  it("should handle empty state on dashboard", () => {
    createUser(testUser);
    cy.visit("/");

    // Since a new user has no data, check for empty-state indicators or zero scores
    cy.get('[data-cy="productivity-score"]').contains("0%").should("be.visible");
  });
});
