import { clearAnalytics, financeAnalytics, seedFinanceAnalytics, seedModuleAnalytics, seedPrices, visitDashboardWithAssistant, waitForAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

/** The Insights section on Home, one block per area. It is part of Premium, so this needs `next dev`. */
describe("AI Insights Dashboard Section", () => {
  const testUser = { email: "insights-test@example.com", name: "Insights Tester", pin: "123456" };
  const modules = ["finance", "health", "habits", "goals", "performance"] as const;

  const health = { averages: { sleep: 7, steps: 8000, calories: 2200, water: 2 }, workouts: { countLast7Days: 6, totalCaloriesBurned: 2000, mostFrequentType: "Running" }, trends: { sleepDelta: 0, stepsDelta: 0 } };
  const habits = { totalActive: 5, completedToday: 3, completionRateThisWeek: 60, longestCurrentStreak: 7, atRiskHabits: [] };
  const goals = { total: 10, completed: 4, inProgress: 4, overdue: 2, completionRate: 40, nearingDeadline: [] };
  const performance = { latestScore: 85, averageScore30Days: 80, trend: 5, strongestMetric: "Focus", weakestMetric: "Energy" };

  type Insights = Partial<Record<(typeof modules)[number], string[]>>;

  /** Opens Home, waits for the app's own first calculation, then puts these insights in its place. */
  const openWith = (insights: Insights) => {
    clearAnalytics(testUser.email);
    visitDashboardWithAssistant();
    cy.get('[data-cy="insights-section"]', { timeout: 30000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email, { ...financeAnalytics, insights: insights.finance ?? [] });
    seedModuleAnalytics(testUser.email, "hel", { ...health, insights: insights.health ?? [] });
    seedModuleAnalytics(testUser.email, "hab", { ...habits, insights: insights.habits ?? [] });
    seedModuleAnalytics(testUser.email, "gol", { ...goals, insights: insights.goals ?? [] });
    seedModuleAnalytics(testUser.email, "per", { ...performance, insights: insights.performance ?? [] });
  };

  const card = (module: (typeof modules)[number]) => cy.get(`[data-cy="insights-card-${module}"]`, { timeout: 10000 });

  beforeEach(() => {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
    seedPrices();
  });

  it("shows a block for every area", () => {
    visitDashboardWithAssistant();
    cy.get('[data-cy="insights-section"]', { timeout: 30000 }).scrollIntoView().should("be.visible");
    for (const module of modules) card(module).should("exist");
  });

  it("says there is not enough data when there are no insights", () => {
    openWith({});
    for (const module of modules) card(module).should("have.attr", "data-cy-state", "empty").and("contain.text", "Not enough data yet");
  });

  it("marks a warning", () => {
    openWith({ finance: ["Negative cash flow — spending exceeds income"] });
    card("finance").should("have.attr", "data-cy-state", "loaded").find('[data-cy="insight-dot"][data-cy-warning="true"]').should("exist");
  });

  it("does not mark good news as a warning", () => {
    openWith({ health: ["Great consistency! You've worked out 5+ times this week."], performance: ["Productivity is trending up this week."] });
    for (const module of ["health", "performance"] as const) {
      card(module).should("have.attr", "data-cy-state", "loaded").find('[data-cy="insight-dot"][data-cy-warning="false"]').should("exist");
      card(module).find('[data-cy="insight-dot"][data-cy-warning="true"]').should("not.exist");
    }
  });

  it("shows insights in all five areas", () => {
    openWith({
      finance: ["Negative cash flow — spending exceeds income"],
      health: ["6 workouts this week"],
      habits: ["Morning Meditation missed last 3 days — at risk"],
      goals: ["2 goals are overdue — focus needed"],
      performance: ["Productivity score rose 12% — keep it up!"],
    });
    for (const module of modules) card(module).should("have.attr", "data-cy-state", "loaded").find('[data-cy="insight-item"]').should("have.length.at.least", 1);
  });
});
