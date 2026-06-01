describe("Performance Review Management", () => {
  const testUser = {
    email: "perf-test@example.com",
    name: "Perf Tester",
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

  it("should prevent creating duplicate reviews for the same period and date", () => {
    createUser(testUser);
    cy.visit("/performance");

    // Create first review
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-date-input"]').type("2026-05-20");
    cy.get('[data-cy="review-period-tabs"]').contains("Daily").click();
    cy.get('[data-cy="review-save-button"]').click();

    // Try to create duplicate review
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-date-input"]').type("2026-05-20");
    cy.get('[data-cy="review-period-tabs"]').contains("Daily").click();
    cy.get('[data-cy="review-save-button"]').click();

    // Verify duplicate toast
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("A review for this period and date already exists.").should("be.visible");
  });

  it("should create a new performance review", () => {
    createUser(testUser);
    cy.visit("/performance");

    cy.get('[data-cy="performance-add-button"]').click();

    // Set Date and Period
    cy.get('[data-cy="review-date-input"]').type("2026-05-19");
    cy.get('[data-cy="review-period-tabs"]').contains("Weekly").click();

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
    cy.get('[data-cy="review-card"]').should("be.visible");
    cy.contains("Weekly").should("be.visible");
  });

  it("should edit an existing review", () => {
    createUser(testUser);
    cy.visit("/performance");

    // Create first
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    // Edit
    cy.get('[data-cy="review-edit-button"]').first().click();
    cy.get('[data-cy="review-notes-input"]').clear().type("Updated notes");
    cy.get('[data-cy="review-save-button"]').click();

    cy.contains("Updated notes").should("be.visible");
  });

  it("should delete a review", () => {
    createUser(testUser);
    cy.visit("/performance");

    // Create first
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-save-button"]').click();

    cy.get('[data-cy="review-delete-trigger"]').first().click();
    cy.get('[data-cy="review-confirm-delete"]').click();

    cy.get('[data-cy="review-card"]').should("not.exist");
  });

  it("should filter reviews by period", () => {
    createUser(testUser);
    cy.visit("/performance");

    // Create Daily Review
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-period-tabs"]').contains("Daily").click();
    cy.get('[data-cy="review-save-button"]').click();

    // Create Weekly Review
    cy.get('[data-cy="performance-add-button"]').click();
    cy.get('[data-cy="review-period-tabs"]').contains("Weekly").click();
    cy.get('[data-cy="review-save-button"]').click();

    // Filter by Daily
    cy.get('[data-cy="performance-filter-tabs"]').contains("Daily").click();
    cy.get('[data-cy="review-card"]').should("have.length", 1);
    cy.contains("Daily").should("be.visible");
    cy.contains("Weekly").should("not.be.visible");

    // Filter by All
    cy.get('[data-cy="performance-filter-tabs"]').contains("All").click();
    cy.get('[data-cy="review-card"]').should("have.length", 2);
  });

  it("should use the FAB to add a review on mobile", () => {
    createUser(testUser);
    cy.visit("/performance");

    // Set viewport to mobile
    cy.viewport("iphone-xr");

    cy.get('[data-cy="performance-fab-button"]').click();
    cy.get('[data-cy="review-save-button"]').should("be.visible");
  });
});
