import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * In the trackers the title and the filters stay put while you scroll, and the summary strip
 * scrolls away with the list. So the strip must sit inside the scrolling area and the filter must not.
 */
const user = { email: "tracker-scroll@example.com", name: "Tracker Scroll", pin: "123456" };

/** The strip is in a scrolling area; the filter is outside it. */
function stripScrollsFilterStays(filterSelector: string) {
  cy.get('[data-cy="summary-strip"]', { timeout: 15000 }).should("exist");
  cy.get('[data-cy="summary-strip"]').then(($strip) => {
    const scroller = $strip[0].closest(".overflow-y-auto");
    expect(scroller, "the strip is inside a scrolling area").to.not.equal(null);
    cy.get(filterSelector).then(($filter) => {
      expect(scroller!.contains($filter[0]), "the filter is not inside that scrolling area").to.equal(false);
    });
  });
}

describe("Trackers: filters stay, the summary strip scrolls", () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    clearIDB();
    createAndLoginUser(user);
  });

  it("Finance: Transactions", () => {
    cy.visit("/finance");
    cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Transactions").click();
    stripScrollsFilterStays('[data-cy="finance-category-filter"]');
  });

  it("Finance: Budgets", () => {
    cy.visit("/finance");
    cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Budgets").click();
    stripScrollsFilterStays('[data-cy="budgets-month-filter"]');
  });

  it("Health: Vitals (logs)", () => {
    cy.visit("/health");
    cy.contains("Vitals", { timeout: 15000 }).click();
    stripScrollsFilterStays('[data-cy="health-logs-month-filter"]');
  });

  it("Health: Workouts", () => {
    cy.visit("/health");
    cy.contains("Workouts", { timeout: 15000 }).click();
    stripScrollsFilterStays('[data-cy="workouts-month-filter"]');
  });

  it("Health: Medicines", () => {
    cy.visit("/health");
    cy.contains("Medicines", { timeout: 15000 }).click();
    stripScrollsFilterStays('[data-cy="medicines-date-filter"]');
  });
});
