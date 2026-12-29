import { clearIDB, createAndLoginUser, putRecord } from "../support/constants";
import { selectFullDate } from "../support/date-picker";
describe("Performance Review Management", () => {
  const testUser = {
    email: "perf-test@example.com",
    name: "Perf Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should prevent creating duplicate reviews for the same period and date", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Create first review (default period = daily)
    cy.get('[data-cy="performance-add-button"]').click();
    selectFullDate('[data-cy="review-date-input"]', "2026-05-20");
    cy.get('[data-cy="review-save-button"]').click();

    // Try to create duplicate review (same date, same default daily period)
    cy.get('[data-cy="performance-add-button"]').click();
    selectFullDate('[data-cy="review-date-input"]', "2026-05-20");
    cy.get('[data-cy="review-save-button"]').click();

    // Verify duplicate toast (repo uses upsert: the existing review is updated)
    cy.contains("Review Updated").should("be.visible");
    cy.contains("A review for this period and date already existed").should("be.visible");
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1);
  });

  it("lists the newest review first, whatever order they were saved in", () => {
    createAndLoginUser(testUser);

    // The ids are in another order than the dates, because the database returns records by id.
    [
      ["review-a", "2026-05-12"],
      ["review-b", "2026-05-24"],
      ["review-c", "2026-05-10"],
      ["review-d", "2026-05-16"],
    ].forEach(([id, day]) => {
      const createdAt = new Date(`${day}T09:00:00`).getTime();
      putRecord("PulseFinanceDB", "reviews", {
        id,
        userEmail: testUser.email,
        reviewKey: id,
        context: "work",
        period: "daily",
        overallScore: 70,
        metrics: { productivity: 70, quality: 70, communication: 70, learning: 70 },
        highlights: [],
        blockers: [],
        improvements: [],
        notes: "",
        createdAt,
        updatedAt: createdAt,
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      });
    });

    cy.visit("/performance");
    cy.get('[data-cy="review-card"]:visible').should("have.length", 4);
    ["24", "16", "12", "10"].forEach((day, index) => {
      cy.get('[data-cy="review-card"]:visible').eq(index).contains(new RegExp(`\\b${day}\\b`)).should("exist");
    });
  });

  it("should create a new performance review", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    cy.get('[data-cy="performance-add-button"]').click();

    // Set Date and Period (open select, then pick Weekly)
    selectFullDate('[data-cy="review-date-input"]', "2026-05-19");
    // By keyboard: a click can land on the next option while the list is still opening.
    cy.get('[data-cy="review-period-tabs"]').click();
    cy.contains('[role="option"]', "Weekly").focus().type("{enter}");
    cy.get('[data-cy="review-period-tabs"]').should("contain", "Weekly");

    // Set Metrics - Using a generic approach as sliders are hard to type into
    // We can check if the default values are present or if we can move them
    // For simplicity in E2E, we'll verify the save works.

    // Add Highlight
    cy.get('[data-cy="review-highlight-section"]')
      .find("input")
      .type("Completed API design{enter}");

    // Add Blocker
    cy.get('[data-cy="review-blocker-section"]')
      .find("input")
      .type("Waiting for PR review{enter}");

    // Add Improvement
    cy.get('[data-cy="review-improvement-section"]')
      .find("input")
      .type("Improve unit test coverage{enter}");

    // Add Notes
    cy.get('[data-cy="review-notes-input"]').type("Overall a good week.");

    cy.get('[data-cy="review-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/performance");
    // No "All" tab any more — weekly reviews live under the Weekly tab
    cy.get('[data-cy="performance-filter-tabs"]').contains("Weekly").click();
    cy.get('[data-cy="review-card"]:visible').should("have.length.gte", 1);
  });

  it("should edit an existing review", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Create first
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    // Edit
    cy.get('[data-cy="review-edit-button"]').first().click();
    cy.get('[data-cy="review-notes-input"]').clear().type("Updated notes");
    cy.get('[data-cy="review-save-button"]').click();

    cy.url().should("not.include", "edit");
    cy.get('[data-cy="review-edit-button"]').first().click();
    cy.get('[data-cy="review-notes-input"]', { timeout: 8000 }).should("have.value", "Updated notes");
  });

  it("should delete a review", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Create first
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    cy.get('[data-cy="review-delete-trigger"]').first().click();
    cy.get('[data-cy="review-confirm-delete"]').click();

    // Feedback: delete success toast
    cy.contains("Review Deleted").should("be.visible");
    cy.get('[data-cy="review-card"]').should("not.exist");
  });

  it("should filter reviews by period", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Create Daily Review (default period = daily, no need to change)
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    // Create Weekly Review (open select, pick Weekly)
    cy.get('[data-cy="performance-add-button"]').click();
    // By keyboard: a click can land on the next option while the list is still opening.
    cy.get('[data-cy="review-period-tabs"]').click();
    cy.contains('[role="option"]', "Weekly").focus().type("{enter}");
    cy.get('[data-cy="review-period-tabs"]').should("contain", "Weekly");
    cy.get('[data-cy="review-save-button"]').click();

    // Filter by Daily (TabbedCarousel renders all panels; use :visible to target active panel only)
    cy.get('[data-cy="performance-filter-tabs"]').contains("Daily").click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1);
    cy.contains("Daily").should("be.visible");
    cy.get('[data-cy="review-card"]:visible').should("not.contain", "Weekly");
    // Clean card: period is the title; the score isn't repeated as a pill
    cy.get('[data-cy="review-card"]:visible').find("h3").should("contain", "Daily review");
    cy.get('[data-cy="review-card"]:visible').should("not.contain", "Score:");
    // Metric rows show each metric's full name (no truncation into icon-only columns)
    cy.get('[data-cy="review-card"]:visible').should("contain", "Communication");

    // Filter by Weekly
    cy.get('[data-cy="performance-filter-tabs"]').contains("Weekly").click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1);
    cy.get('[data-cy="performance-filter-tabs"]').should("not.contain", "All");
  });

  it("should add a review from the empty state on mobile (no FAB while it shows)", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Set viewport to mobile
    cy.viewport("iphone-xr");

    cy.get('[data-cy="performance-fab-button"]').should("not.exist");
    cy.contains("button", "Add Review").click();
    cy.get('[data-cy="review-save-button"]').should("be.visible");
  });

  it("fills the tab panel with the empty state, like the other trackers", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // With no reviews, the centred empty state must stretch to the full tab
    // panel height rather than shrinking to its content.
    cy.contains("h3", "No daily reviews")
      .closest(".rounded-3xl")
      .then(($empty) => {
        const panelHeight = $empty.parent().innerHeight() ?? 0;
        expect($empty.outerHeight()).to.be.closeTo(panelHeight, 1);
      });
  });

  it("should show the Ledger review card: overall ring, lowest pill, metric bars, delete only", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    cy.get('[data-cy="review-card"]').first().within(() => {
      cy.get('[role="img"][aria-label^="Overall score"]').should("exist");
      cy.contains("Lowest:").should("be.visible");
      cy.get('[role="progressbar"][aria-label$="out of 100"]').should("have.length.gte", 1);
      cy.get('[aria-label="Delete review"]').should("be.visible");
      cy.get("svg.lucide-pencil").should("not.exist");
    });
  });
});
