import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectFullDate } from "../support/date-picker";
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

  it("opens the add form inside the app shell on desktop", () => {
    cy.viewport(1400, 800);
    createAndLoginUser(testUser);
    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();

    // The form lives in the content area, so the sidebar and top bar stay put.
    cy.get('#app-content [data-slot="dialog-content"]').should("be.visible");
    cy.get('[data-cy="sidebar-logo"]').should("be.visible");
    cy.get("header").should("be.visible");

    // Navigating from the sidebar still works while the form is open.
    cy.contains("a", "Habits").click();
    cy.url().should("include", "/habits");
  });

  it("opens the add form inside the app shell on mobile, using the full height", () => {
    cy.viewport("iphone-x");
    createAndLoginUser(testUser);
    cy.visit("/goals/add");

    cy.get('#app-content [data-slot="dialog-content"]').should("be.visible");
    // The floating dock is hidden so the form gets the whole height.
    cy.get('[data-cy="bottom-nav"]').should("not.be.visible");
    cy.get('[data-cy="goal-save-button"]').then(($save) => {
      expect($save[0].getBoundingClientRect().bottom, "Save bottom vs viewport").to.be.at.least(
        Cypress.config("viewportHeight") - 40,
      );
    });
  });

  it("keeps milestones and tasks in one steps list, with a milestone flag", () => {
    cy.viewport("iphone-x");
    createAndLoginUser(testUser);
    cy.visit("/goals/add");
    cy.get('[data-cy="goal-title-input"]').type("Steps Goal");
    cy.contains("Progress").click();

    // A step is a task by default; the flag makes the next one a milestone.
    cy.get('[data-cy="goal-step-input"]').type("Write first test{enter}");
    cy.get('[data-cy="goal-step-kind-toggle"]').click().should("have.attr", "aria-pressed", "true");
    cy.get('[data-cy="goal-step-input"]').type("Ship v1{enter}");

    cy.contains('[role="checkbox"]', "Write first test").should("have.attr", "data-kind", "task");
    cy.contains('[role="checkbox"]', "Ship v1").should("have.attr", "data-kind", "milestone");

    // Ticking a step updates the shared count.
    cy.contains('[role="checkbox"]', "Ship v1").click();
    cy.contains("1 of 2 steps done").should("be.visible");
  });

  it("should disable the save button when required fields are missing, without showing a premature error", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    // Emptying a required field keeps Save disabled, but shouldn't nag with
    // an inline error until the user has actually entered something invalid.
    cy.get('[data-cy="goal-title-input"]').type(" ").clear();
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");
    cy.contains("Title is required").should("not.exist");
    // Disabled Save explains itself instead of silently doing nothing.
    cy.get('[data-cy="goal-save-hint"]').should("be.visible");

    // The goal sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
  });

  it("should prevent creating duplicate goals (case-insensitive)", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create first goal
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Try to create duplicate goal with different casing
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("LEARN TYPESCRIPT");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Verify duplicate toast appears
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("A goal with this title already exists.").should("be.visible");

    // Close the dialog (it stays open after duplicate rejection) with Escape, then verify count
    cy.get("body").type("{esc}");
    cy.get('[data-cy="goals-tabs"]').should("contain", "Active (1)");
  });

  it("should create a new goal with details, milestones, and tasks", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();

    cy.get('[data-cy="goal-title-input"]').type("Learn Cypress");
    cy.get('[data-cy="goal-description-input"]').type("Master E2E testing");
    // Priority is a three-way toggle, not a dropdown.
    cy.get('[data-cy="goal-priority-high"]').click();
    cy.get('[data-cy="goal-priority-high"]').should("have.attr", "aria-pressed", "true");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");

    // Switch to Progress tab to access milestone and task inputs
    cy.contains("Progress").click();

    // Add a milestone (flag on), then a task (flag off)
    cy.get('[data-cy="goal-step-kind-toggle"]').click();
    cy.get('[data-cy="goal-step-input"]').type("Read Docs{enter}");
    cy.get('[data-cy="goal-step-kind-toggle"]').click();
    cy.get('[data-cy="goal-step-input"]').type("Write first test{enter}");

    cy.get('[data-cy="goal-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/goals");
    cy.get('[data-cy="goal-card"]').should("contain", "Learn Cypress");
  });

  it("should show a lowercase goal title with a capital first letter on the card", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("drink more water");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-card"]').find("h3").should("have.text", "Drink more water");
  });

  it("should edit an existing goal", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Create first to edit
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Original Title");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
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
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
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
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    // Filter by active
    cy.get('[data-cy="goals-tabs"]').contains("Active").click();
    cy.get('[data-cy="goal-card"]').should("contain", "Active Goal");

    // Filter by completed (should be empty)
    cy.get('[data-cy="goals-tabs"]').contains("Completed").click();
    cy.get('[data-cy="goal-card"]:visible').should("not.exist");
  });

  it("should auto-commit unsubmitted step text instead of blocking save", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Pending Item Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");

    cy.contains("Progress").click();

    // Commit one task, then type a milestone but don't press enter or click
    // add: the save button must stay enabled and clicking Save should still
    // commit the pending text instead of silently discarding it.
    cy.get('[data-cy="goal-step-input"]').type("Pending Task{enter}");
    cy.get('[data-cy="goal-step-kind-toggle"]').click();
    cy.get('[data-cy="goal-step-input"]').type("Pending Milestone");
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled").click();

    cy.contains("Goal added").should("be.visible");
    // Verify the pending text was actually committed to the saved record
    // (not silently dropped), by reading the persisted goal directly rather
    // than reopening the edit dialog immediately — reopening a second
    // dialog right after this one closes hits a separate, pre-existing
    // dialog-close timing issue unrelated to this fix.
    cy.window().then((win) => {
      return new Cypress.Promise((resolve, reject) => {
        const req = win.indexedDB.open("PulseFinanceDB");
        req.onsuccess = () => {
          const db = req.result;
          const store = db.transaction("goals", "readonly").objectStore("goals");
          const getAll = store.getAll();
          getAll.onsuccess = () => {
            const goal = getAll.result.find(
              (g: { title: string }) => g.title === "Pending Item Goal",
            );
            db.close();
            expect(goal?.milestones?.map((m: { title: string }) => m.title)).to.include(
              "Pending Milestone",
            );
            expect(goal?.tasks?.map((t: { title: string }) => t.title)).to.include(
              "Pending Task",
            );
            resolve();
          };
          getAll.onerror = () => reject(getAll.error);
        };
      });
    });
  });

  it("should update progress when a milestone is completed", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Progress Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");

    // Use the "Progress" tab to add milestone
    cy.get('[role="dialog"]').contains("Progress").click();
    cy.get('[data-cy="goal-step-kind-toggle"]').click();
    cy.get('[data-cy="goal-step-input"]').type("Milestone 1{enter}");
    // Wait for milestone to be added (milestoneInput cleared → save button enabled)
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled").click();

    // Verify 0% progress
    cy.get('[data-cy="goal-card"]').should("contain", "0%");

    // Edit to complete milestone
    cy.get('[data-cy="goal-edit-button"]').first().click();
    // Use scoped selector: GoalCard also has "Progress" text, must scope to dialog
    cy.get('[role="dialog"]').contains("Progress").click();

    // Each milestone is a tinted chip that acts as a checkbox (role="checkbox").
    cy.contains('[role="checkbox"]', "Milestone 1").click();

    cy.get('[data-cy="goal-save-button"]').click();

    // Verify 100% progress (1/1)
    cy.get('[data-cy="goal-card"]').should("contain", "100%");
    // Clean-bar layout: a single progressbar reflecting the goal's progress
    cy.get('[data-cy="goal-card"]').first().find('[role="progressbar"]').should("have.attr", "aria-valuenow", "100");
  });

  it("shows the same goals on the Dashboard card and the Goals Tracker page for a given context", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // New goal defaults to "personal" context (activeContext starts as "all").
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Context Consistency Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();
    cy.get('[data-cy="goal-card"]').should("contain", "Context Consistency Goal");

    const setActiveContext = (context: "work" | "personal") => {
      cy.window().then((win) => {
        const stored = JSON.parse(win.localStorage.getItem("persist:pulse-app") || "{}");
        const app = JSON.parse(stored.app || "{}");
        app.activeContext = context;
        stored.app = JSON.stringify(app);
        win.localStorage.setItem("persist:pulse-app", JSON.stringify(stored));
      });
      cy.reload();
    };

    // Regression: GoalsProgress (dashboard card) used to ignore activeContext
    // while GoalsTracker filtered by it, so a "personal" goal would show on
    // the dashboard but disappear from the Goals page while in Work mode.
    setActiveContext("work");
    cy.visit("/");
    cy.get('[data-cy="goals-progress-card"]').should("not.contain", "Context Consistency Goal");
    cy.visit("/goals");
    cy.contains("Context Consistency Goal").should("not.exist");

    setActiveContext("personal");
    cy.visit("/");
    cy.get('[data-cy="goals-progress-card"]').should("contain", "Context Consistency Goal");
    cy.visit("/goals");
    cy.get('[data-cy="goal-card"]').should("contain", "Context Consistency Goal");
  });

  it("should show a newly-created goal immediately when created while Work context is active", () => {
    createAndLoginUser(testUser);

    // Fix: AddGoalPage's handleSave rebuilt the payload passed to
    // goalsRepo.createGoal field-by-field and omitted `context` entirely,
    // even though GoalDialog always computes one from the active context.
    // The new goal silently saved with context=undefined, which the list's
    // `(g.context ?? "personal") === activeContext` filter only matches
    // against "personal" — so a goal created while in Work context vanished
    // from the Goals page immediately after creation.
    cy.window().then((win) => {
      const stored = JSON.parse(win.localStorage.getItem("persist:pulse-app") || "{}");
      const app = JSON.parse(stored.app || "{}");
      app.activeContext = "work";
      stored.app = JSON.stringify(app);
      win.localStorage.setItem("persist:pulse-app", JSON.stringify(stored));
    });
    cy.reload();

    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Work Context Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-card"]').should("contain", "Work Context Goal");
  });

  it("should show the Ledger goal card: ring, priority pill, delete only", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Ledger Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.get('[data-cy="goal-card"]').within(() => {
      cy.get('[role="img"][aria-label*="percent of the goal reached"]').should("exist");
      cy.get('[role="progressbar"][aria-label="Goal progress"]').should("exist");
      cy.contains("priority").should("be.visible");
      cy.get('[aria-label="Delete goal"]').should("be.visible");
      cy.contains("button", "Update progress").should("be.visible");
      cy.get("svg.lucide-pencil").should("not.exist");
    });
  });
});
