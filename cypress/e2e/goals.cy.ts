import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Goals Management", () => {
  const testUser = {
    email: "goals-test@example.com",
    name: "Goals Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should show validation errors when required fields are missing", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    // Try to save with empty title
    cy.get('[data-cy="goal-title-input"]').type(" ").clear();
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");
    cy.contains("Title is required").should("be.visible");

    cy.contains("Cancel").click();
  });

  it("should prevent creating duplicate goals (case-insensitive)", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create first goal
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });
    cy.get('[data-cy="goal-save-button"]').click();

    // Try to create duplicate goal with different casing
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("LEARN TYPESCRIPT");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });
    cy.get('[data-cy="goal-save-button"]').click();

    // Verify duplicate toast appears
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("A goal with this title already exists.").should("be.visible");

    // Close the dialog (it stays open after duplicate rejection), then verify count
    cy.contains("Cancel").click();
    // TabbedCarousel renders all tabs in DOM; 1 active goal = 2 goal-card elements (active + all)
    cy.get('[data-cy="goals-tabs"]').should("contain", "Active (1)");
  });

  it("should create a new goal with details, milestones, and tasks", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    cy.get('[data-cy="goal-title-input"]').type("Learn Cypress");
    cy.get('[data-cy="goal-description-input"]').type("Master E2E testing");
    cy.get('[data-cy="goal-priority-select"]').click();
    cy.contains("High").click();
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });

    // Switch to Progress tab to access milestone and task inputs
    cy.contains("Progress").click();

    // Add a milestone
    cy.get('[data-cy="goal-milestone-input"]').type("Read Docs{enter}");

    // Add a task
    cy.get('[data-cy="goal-task-input"]').type("Write first test{enter}");

    cy.get('[data-cy="goal-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/goals");
    cy.get('[data-cy="goal-card"]').should("contain", "Learn Cypress");
  });

  it("should edit an existing goal", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create first to edit
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Original Title");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });
    cy.get('[data-cy="goal-save-button"]').click();
    cy.contains("Goal added").should("be.visible");
    cy.get('[data-cy="goal-card"]').should("contain", "Original Title");

    // Edit
    cy.get('[data-cy="goal-edit-button"]').first().click();
    cy.get('[data-cy="goal-title-input"]').clear().type("Updated Title");
    cy.get('[data-cy="goal-save-button"]').click();

    // Feedback + the list refetches after the update mutation invalidates goals
    cy.contains("Goal updated").should("be.visible");
    cy.get('[data-cy="goal-card"]').should("contain", "Updated Title");
  });

  it("should delete a goal", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create first
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("To Be Deleted");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-delete-trigger"]').first().click();
    cy.get('[data-cy="goal-confirm-delete"]').click();

    // Feedback: delete success toast
    cy.contains("Goal deleted").should("be.visible");
    cy.contains("To Be Deleted").should("not.exist");
  });

  it("should filter goals by status", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create an active goal
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Active Goal");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });
    cy.get('[data-cy="goal-save-button"]').click();

    // Filter by active
    cy.get('[data-cy="goals-tabs"]').contains("Active").click();
    cy.get('[data-cy="goal-card"]').should("contain", "Active Goal");

    // Filter by completed (should be empty)
    cy.get('[data-cy="goals-tabs"]').contains("Completed").click();
    cy.get('[data-cy="goal-card"]:visible').should("not.exist");
  });

  it("should disable save button when milestones or tasks are pending", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Pending Item Goal");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });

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
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Progress Goal");
    cy.get('[data-cy="goal-due-date-input"]').invoke('val', '2026-12-31').trigger('change', { force: true });

    // Use the "Progress" tab to add milestone
    cy.get('[role="dialog"]').contains("Progress").click();
    cy.get('[data-cy="goal-milestone-input"]').type("Milestone 1{enter}");
    // Wait for milestone to be added (milestoneInput cleared → save button enabled)
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled").click();

    // Verify 0% progress
    cy.get('[data-cy="goal-card"]').should("contain", "0%");

    // Edit to complete milestone
    cy.get('[data-cy="goal-edit-button"]').first().click();
    // Use scoped selector: GoalCard also has "Progress" text, must scope to dialog
    cy.get('[role="dialog"]').contains("Progress").click();

    // Radix Checkbox renders as <button role="checkbox">, not <input type="checkbox">
    cy.contains("Milestone 1").parent().find('[role="checkbox"]').click();

    cy.get('[data-cy="goal-save-button"]').click();

    // Verify 100% progress (1/1)
    cy.get('[data-cy="goal-card"]').should("contain", "100%");
  });
});
