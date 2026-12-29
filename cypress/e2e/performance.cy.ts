import { typedDb } from "../../src/db/dexie";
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

    // Create first review (default period = weekly)
    cy.get('[data-cy="performance-add-button"]').click();
    selectFullDate('[data-cy="review-date-input"]', "2026-05-20");
    cy.get('[data-cy="review-save-button"]').click();

    // Try to create duplicate review (same date, same default period)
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
    cy.get('[data-cy="performance-tab-daily"]').click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 4);
    ["24", "16", "12", "10"].forEach((day, index) => {
      cy.get('[data-cy="review-card"]:visible').eq(index).contains(new RegExp(`\\b${day}\\b`)).should("exist");
    });
  });

  it("should create a new performance review", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    cy.get('[data-cy="performance-add-button"]').click();

    // Set Date and Period (open select, then pick Daily)
    selectFullDate('[data-cy="review-date-input"]', "2026-05-19");
    // By keyboard: a click can land on the next option while the list is still opening.
    cy.get('[data-cy="review-period-tabs"]').click();
    cy.contains('[role="option"]', "Daily").focus().type("{enter}");
    cy.get('[data-cy="review-period-tabs"]').should("contain", "Daily");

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
    // Each period has its own tab.
    cy.get('[data-cy="performance-tab-daily"]').click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1).and("contain", "Completed API design");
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

    cy.get('[data-cy="review-edit-button"]').first().click();
    cy.get('[data-cy="review-delete-trigger"]').click();
    cy.get('[data-cy="review-confirm-delete"]').click();

    // Feedback: delete success toast
    cy.contains("Review Deleted").should("be.visible");
    cy.get('[data-cy="review-card"]').should("not.exist");
  });

  it("should filter reviews by period", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Create a daily review
    cy.get('[data-cy="performance-add-button"]').click();
    // By keyboard: a click can land on the next option while the list is still opening.
    cy.get('[data-cy="review-period-tabs"]').click();
    cy.contains('[role="option"]', "Daily").focus().type("{enter}");
    cy.get('[data-cy="review-period-tabs"]').should("contain", "Daily");
    cy.get('[data-cy="review-save-button"]').click();
    cy.get('[data-cy="review-save-button"]').should("not.exist");

    // Create a weekly review (the default period)
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();
    cy.get('[data-cy="review-save-button"]').should("not.exist");

    cy.get('[data-cy="performance-tab-daily"]').click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1);
    cy.get('[data-cy="review-edit-button"]').should("have.attr", "aria-label").and("match", /^Edit Daily review/);

    cy.get('[data-cy="performance-tab-weekly"]').click();
    cy.get('[data-cy="review-card"]:visible').should("have.length", 1);
    cy.get('[data-cy="review-edit-button"]').should("have.attr", "aria-label").and("match", /^Edit Weekly review/);
    cy.get('[data-cy="page-tabs"]').should("not.contain", "All");
  });

  it("should add a review from a phone", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    // Set viewport to mobile
    cy.viewport("iphone-xr");

    cy.contains("No weekly reviews").should("be.visible");
    cy.get('[data-cy="performance-fab-button"]').click();
    cy.get('[data-cy="review-save-button"]').should("be.visible");
  });

  it("opened by its address, a review saves, opens and closes on the Work page", () => {
    createAndLoginUser(testUser);

    cy.visit("/performance/add");
    cy.get('[data-cy="review-save-button"]', { timeout: 20000 }).should("not.be.disabled").click();
    cy.contains("Review Added", { timeout: 10000 }).should("exist");
    cy.location("pathname").should("eq", "/performance");
    cy.get('[data-cy="review-save-button"]').should("not.exist");

    cy.visit("/performance/add");
    cy.get('[data-cy="dialog-close-button"]', { timeout: 20000 }).click();
    cy.location("pathname").should("eq", "/performance");

    cy.wrap(null)
      .then(() => typedDb.reviews.toArray())
      .then((rows) => {
        expect(rows).to.have.length(1);
        cy.visit(`/performance/edit/${rows[0].id}`);
      });
    cy.get('[data-cy="review-delete-trigger"]', { timeout: 20000 }).click();
    cy.get('[data-cy="review-confirm-delete"]').click();
    cy.contains("Review Deleted", { timeout: 10000 }).should("exist");
    cy.location("pathname").should("eq", "/performance");
  });

  it("shows the score as the page's number, and the metrics under it", () => {
    createAndLoginUser(testUser);
    cy.visit("/performance");

    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    cy.get('[data-cy="page-lead"]').should("contain", "75").and("contain", "out of 100 this week");
    cy.contains("Communication").should("be.visible");
    cy.get('[data-cy="review-card"]').should("have.length", 1).and("contain", "75");
  });
});
