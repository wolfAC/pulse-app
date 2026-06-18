import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Dashboard", () => {
  const testUser = {
    email: "dash-test@example.com",
    name: "Dashboard Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should render all dashboard cards", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    cy.contains("Dashboard").should("be.visible");
    cy.contains("Track your productivity, health, and goals all in one place.").should("be.visible");

    // Verify presence of key components
    cy.get('[data-cy="productivity-score-card"]').should("exist");
    cy.get('[data-cy="goals-progress-card"]').should("exist");
    cy.get('[data-cy="health-summary-card"]').should("exist");
    cy.get('[data-cy="weekly-activity-chart"]').should("exist");
    cy.get('[data-cy="finance-score-card"]').should("exist");
    cy.get('[data-cy="spending-trend-chart"]').should("exist");
  });

  it("should handle empty state on dashboard", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    // Since a new user has no data, check for empty-state indicators or zero scores
    cy.get('[data-cy="productivity-score"]').contains("0").should("exist");
  });
});
