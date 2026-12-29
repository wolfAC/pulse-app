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

  it("should render all dashboard sections", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    cy.contains("Good ").should("be.visible");
    cy.contains("Still to do today").should("exist");
    cy.get('[data-cy="home-todo-free"]', { timeout: 20000 }).should("contain", "Your day is free");

    cy.get('[data-cy="productivity-score-card"]', { timeout: 20000 }).should("exist");
    cy.get('[data-cy="goals-progress-card"]').should("exist");
    cy.get('[data-cy="health-summary-card"]').should("exist");
    cy.get('[data-cy="weekly-activity-chart"]').should("exist");
    cy.get('[data-cy="finance-score-card"]').should("exist");
    cy.get('[data-cy="spending-trend-chart"]').should("exist");
  });

  it("shows the spending figures with a prompt to set a budget when none exists", () => {
    createAndLoginUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="finance-score-card"]', { timeout: 15000 }).should("contain", "Savings rate");
    cy.get('[data-cy="finance-score-card"]').should("contain", "Income").and("contain", "spent").and("contain", "Saved");
    cy.get('[data-cy="finance-score-card"]').contains("button", "Set a budget").click();
    cy.location("pathname").should("eq", "/finance/budget/add");
  });

  it("should handle empty state on dashboard", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    // Since a new user has no data, check for empty-state indicators or zero scores
    cy.get('[data-cy="productivity-score-card"]').should("contain", "0");
  });

  it("shows an add-habit prompt instead of blank space when there are no habits", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    cy.get('[data-cy="habit-streak-summary-card"]').should("exist").scrollIntoView();
    cy.get('[data-cy="habit-streak-summary-card"]').within(() => {
      cy.contains("No habits yet").should("be.visible");
      cy.get('[data-cy="habit-streak-summary-add-habit"]').should("be.visible");
    });
  });
});
