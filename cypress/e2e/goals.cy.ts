describe("Goals Management", () => {
  const testUser = {
    email: "goals-test@example.com",
    name: "Goals Tester",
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

  it("should show validation errors when required fields are missing", () => {
    createUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    // Try to save with empty title
    cy.get('[data-cy="goal-title-input"]').type(" ").clear();
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");
    cy.contains("Title is required").should("be.visible");

    cy.contains("Cancel").click();
  });

  it("should prevent creating duplicate goals (case-insensitive)", () => {
    createUser(testUser);
    cy.visit("/goals");

    // Create first goal
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Try to create duplicate goal with different casing
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("LEARN TYPESCRIPT");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Verify duplicate toast appears
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("This entry already exists.").should("be.visible");

    // Verify it wasn't created (should still only have 1)
    cy.get('[data-cy="goal-card"]').should("have.length", 1);
  });

  it("should create a new goal with details, milestones, and tasks", () => {
    createUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    cy.get('[data-cy="goal-title-input"]').type("Learn Cypress");
    cy.get('[data-cy="goal-description-input"]').type("Master E2E testing");
    cy.get('[data-cy="goal-priority-select"]').click();
    cy.contains("High").click();
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");

    // Add a milestone
    cy.get('[data-cy="goal-milestone-input"]').type("Read Docs{enter}");
    cy.get('[data-cy="goal-milestone-add-button"]').click(); // Testing double add or just ensure it works

    // Add a task
    cy.get('[data-cy="goal-task-input"]').type("Write first test{enter}");

    cy.get('[data-cy="goal-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/goals");
    cy.get('[data-cy="goal-card"]').should("contain", "Learn Cypress");
  });

  it("should edit an existing goal", () => {
    createUser(testUser);
    cy.visit("/goals");

    // Create first to edit
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Original Title");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Edit
    cy.get('[data-cy="goal-edit-button"]').first().click();
    cy.get('[data-cy="goal-title-input"]').clear().type("Updated Title");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-card"]').should("contain", "Updated Title");
  });

  it("should delete a goal", () => {
    createUser(testUser);
    cy.visit("/goals");

    // Create first
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("To Be Deleted");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-delete-trigger"]').first().click();
    cy.get('[data-cy="goal-confirm-delete"]').click();

    cy.get('[data-cy="goal-card"]').should("not.contain", "To Be Deleted");
  });

  it("should create a daily habit", () => {
    createUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-type-toggle"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Read 10 pages");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-card"]').should("contain", "Read 10 pages");
  });

  it("should filter goals by status", () => {
    createUser(testUser);
    cy.visit("/goals");

    // Create an active goal
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Active Goal");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Filter by active
    cy.get('[data-cy="goals-tabs"]').contains("Active").click();
    cy.get('[data-cy="goal-card"]').should("contain", "Active Goal");

    // Filter by completed (should be empty)
    cy.get('[data-cy="goals-tabs"]').contains("Completed").click();
    cy.get('[data-cy="goal-card"]').should("not.exist");
  });

  it("should disable save button when milestones or tasks are pending", () => {
    createUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Pending Item Goal");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");

    cy.contains("Progress").click();

    // Type something into milestone input but don't press enter or click add
    cy.get('[data-cy="goal-milestone-input"]').type("Pending Milestone");
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");

    // Clear the input or add the milestone
    cy.get('[data-cy="goal-milestone-add-button"]').click();
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled");

    // Type something into task input
    cy.get('[data-cy="goal-task-input"]').type("Pending Task");
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");

    // Add the task
    cy.get('[data-cy="goal-task-add-button"]').click();
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled");
  });

  it("should update progress when a milestone is completed", () => {
    createUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Progress Goal");
    cy.get('[data-cy="goal-due-date-input"]').type("2026-12-31");

    // Use the "Progress" tab to add milestone
    // Note: The dialog starts on 'details'. Need to switch to 'progress'.
    // Since NavTabs doesn't have data-cy for individual tabs, I'll use contains.
    cy.contains("Progress").click();
    cy.get('[data-cy="goal-milestone-input"]').type("Milestone 1{enter}");
    cy.get('[data-cy="goal-save-button"]').click();

    // Verify 0% progress
    cy.get('[data-cy="goal-card"]').should("contain", "0%");

    // Edit to complete milestone
    cy.get('[data-cy="goal-edit-button"]').first().click();
    cy.contains("Progress").click();

    // The checkbox is next to the milestone title.
    // I'll find the checkbox for "Milestone 1".
    cy.contains("Milestone 1").parent().find('input[type="checkbox"]').check();

    cy.get('[data-cy="goal-save-button"]').click();

    // Verify 100% progress (1/1)
    cy.get('[data-cy="goal-card"]').should("contain", "100%");
  });
});
