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

  it("shows the spending card with a prompt to set a budget when none exists", () => {
    createAndLoginUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="finance-score-card"]', { timeout: 15000 }).should("contain", "Spending ·");
    cy.get('[data-cy="finance-score-card"]').should("contain", "Income").and("contain", "Spent").and("contain", "Saved");
    cy.get('[data-cy="finance-score-card"]').contains("a", "Set a budget").should("have.attr", "href", "/finance/budget/add");
  });

  it("should handle empty state on dashboard", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    // Since a new user has no data, check for empty-state indicators or zero scores
    cy.get('[data-cy="productivity-score"]').contains("0").should("exist");
  });

  it("shows an add-habit prompt instead of blank space when there are no habits", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    // Regression: HabitStreakSummary returned null with zero habits, leaving
    // an empty grid slot next to Health Summary / Learning Snapshot.
    cy.get('[data-cy="habit-streak-summary-card"]').should("exist").scrollIntoView();
    cy.get('[data-cy="habit-streak-summary-card"]').within(() => {
      cy.contains("No habits yet").should("be.visible");
      cy.get('[data-cy="habit-streak-summary-add-habit"]').should("be.visible");
    });
  });

  it("places the weekly activity and spending trend charts side by side on desktop", () => {
    // lg breakpoint (>=1024px) — below this the charts intentionally stack full-width.
    cy.viewport(1280, 900);
    createAndLoginUser(testUser);
    cy.visit("/");

    // Regression: SpendingTrendChart previously hardcoded its own
    // "col-span-full lg:col-span-2", which made it as wide as the 2-col
    // WeeklyActivityChart next to it, forcing it to wrap onto its own row
    // instead of filling the remaining 1-col slot on the same row.
    cy.get('[data-cy="weekly-activity-chart"]')
      .then(($weekly) => $weekly[0].getBoundingClientRect().top)
      .then((weeklyTop) => {
        cy.get('[data-cy="spending-trend-chart"]')
          .then(($spending) => $spending[0].getBoundingClientRect().top)
          .should("eq", weeklyTop);
      });
  });

  it("stretches the goals progress card to match the productivity/finance column", () => {
    // lg breakpoint (>=1024px) — Goals Progress (2 cols) sits next to the
    // stacked Productivity+Finance column (1 col) in the same grid row.
    cy.viewport(1280, 900);
    createAndLoginUser(testUser);
    cy.visit("/");

    // Regression: GoalsProgress's Card had no height class, so it kept its
    // own content height instead of stretching to fill the grid row — it
    // ended well above the taller Productivity+Finance column, leaving a
    // large empty gap underneath it.
    cy.get('[data-cy="finance-score-card"]')
      .then(($finance) => $finance[0].getBoundingClientRect().bottom)
      .then((financeBottom) => {
        cy.get('[data-cy="goals-progress-card"]')
          .then(($goals) => $goals[0].getBoundingClientRect().bottom)
          .should("be.closeTo", financeBottom, 1);
      });
  });
});
