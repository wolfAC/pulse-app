import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Health Tracker", () => {
  const testUser = {
    email: "health-test@example.com",
    name: "Health Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should navigate between health tabs", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();
    cy.url().should("include", "/health");

    cy.contains("Medicines").click();
    cy.url().should("include", "/health");

    cy.contains("Vitals").click();
    cy.url().should("include", "/health");

    cy.contains("Analytics").click();
    cy.url().should("include", "/health");
    cy.get('[data-cy="health-add-button"]').should("be.disabled");

    cy.contains("Vitals").click();
    cy.get('[data-cy="health-add-button"]').should("not.be.disabled");
  });

  it("should start with the Add button disabled when deep-linking directly into the Analytics tab", () => {
    createAndLoginUser(testUser);

    // Distinct code path from clicking the "Analytics" tab: the tab starts
    // active on first render via the `?tab=` search param (see the effect in
    // health-tracker.tsx reading searchParams.get("tab")), not via a later
    // click-driven state update.
    cy.visit("/health?tab=analytics");
    cy.url().should("include", "tab=analytics");
    cy.get('[data-cy="health-add-button"]').should("be.disabled");

    cy.contains("Vitals").click();
    cy.get('[data-cy="health-add-button"]').should("not.be.disabled");
  });

  it("hides (rather than disables) the mobile FAB on the Analytics tab", () => {
    // NOTE: this documents a known inconsistency with the desktop header
    // button above, which stays rendered but disabled on Analytics. The
    // mobile FAB is still fully unmounted instead — an intentional-for-now
    // product decision left untouched here, not an endorsement.
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/health");

    // An empty tracker shows its own "Add Entry" button instead of the FAB.
    cy.get('[aria-label="Add health entry"]').should("not.exist");
    cy.contains("button", "Add Entry").should("be.visible");

    cy.contains("Analytics").click();
    cy.get('[aria-label="Add health entry"]').should("not.exist");

    cy.contains("Vitals").click();
    cy.get('[aria-label="Add health entry"]').should("be.visible");
  });

  it("should disable Save when the metric value is empty", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");

    // Fixed: the Save button's enabled state now mirrors the tab's real
    // required fields (healthUnionSchema), not react-hook-form's lenient
    // whole-form `isValid` — so an empty required field keeps it disabled
    // instead of letting the user submit and only find out afterward.
    cy.get('input[name="metricValue"]').type("x").clear();
    cy.get('[data-cy="health-submit-button"]').should("be.disabled");

    cy.get('input[name="metricValue"]').type("10000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled");

    // The vital sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should update (upsert) an existing vital entry when resubmitted for the same date/type", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("8000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");

    // Resubmitting the same date/type should correct the existing entry
    // instead of being blocked as a duplicate.
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("9000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Record Updated").should("be.visible");
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should add a workout entry", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/workout/add");

    // "Running" is already the default workout type — no combobox interaction needed
    cy.get('input[placeholder="Morning Run"]').type("Morning Run");
    cy.get('input[placeholder="45"]').type("30");
    cy.get('input[placeholder="300"]').type("250");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should edit an existing workout entry", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Evening Jog");
    cy.get('input[placeholder="45"]').type("20");
    cy.get('input[placeholder="300"]').type("150");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.contains("Workouts").click();
    cy.contains("Evening Jog").should("be.visible");

    // The card title is the edit trigger (no pencil or actions menu).
    cy.get('[aria-label="Edit Evening Jog"]').click();

    cy.url().should("include", "/health/workout/edit/");
    cy.contains("Edit Workout").should("be.visible");
    cy.get('input[placeholder="Morning Run"]').should("have.value", "Evening Jog");
    cy.get('input[placeholder="45"]').should("have.value", "20");
    cy.get('input[placeholder="300"]').should("have.value", "150");

    cy.get('input[placeholder="45"]').clear().type("35");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("not.include", "edit");
    cy.contains("Workouts").click();
    cy.contains("Evening Jog").parents(".group").contains("35m").should("be.visible");
  });

  it("shows the ledger workout card with a ring and only a delete action", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Ledger Run");
    cy.get('input[placeholder="45"]').type("30");
    cy.get('input[placeholder="300"]').type("200");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.contains("Workouts").click();
    cy.get('[data-cy="workout-card"]').within(() => {
      cy.get('[role="img"][aria-label*="percent of this week"]').should("exist");
      cy.contains("of weekly").should("be.visible");
      cy.contains("Energy").should("be.visible");
      cy.get('[aria-label="Delete Ledger Run"]').should("be.visible");
      cy.get('[aria-label="Edit Ledger Run"]').should("be.visible");
      cy.contains("Workout actions").should("not.exist");
    });
    cy.get('[aria-label="Delete Ledger Run"]').click();
    cy.contains("Delete workout?").should("be.visible");
    cy.contains("button", "Cancel").click();
  });

  it("shows the ledger medicine card with a dose ring and Mark taken", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.contains("Medicines").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Vitamin D"]').type("Ledger Med");
    cy.get('input[placeholder="500"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.contains("Medicines").click();
    cy.get('[data-cy="medicine-card"]').within(() => {
      cy.contains("Dose due").should("be.visible");
      cy.get('[role="img"][aria-label*="doses taken"], [role="img"][aria-label*="dose taken"]').should("exist");
      cy.get('[aria-label="Delete Ledger Med"]').should("be.visible");
      cy.contains("Edit medicine").should("not.exist");
      cy.get('[data-cy="medicine-toggle"]').contains("Mark taken").click();
      cy.contains("All taken today").should("be.visible");
      cy.get('[data-cy="medicine-toggle"]').should("contain", "Taken · undo");
    });
  });

  it("shows the ledger metric cards on the overview", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("7");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");
    cy.visit("/health");
    cy.contains("Analytics").click();
    cy.get('[data-cy="metric-card"]').should("have.length", 4);
    cy.get('[data-cy="metric-card"]').first().within(() => {
      cy.contains("Last 7 days").should("be.visible");
      cy.contains("Log a few more days to see the trend").should("be.visible");
    });
  });

  it("should not lose entered data when switching tabs inside the Add Vital dialog", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");

    // Fixed: the tab switcher used to let you flip to Workout/Medicine and
    // submit there, but the page's onSave only ever persists a "metric" —
    // any other tab's submission silently did nothing. The switcher is now
    // locked to the single tab this route is scoped to. Scoped to the
    // dialog itself since the underlying page (rendered behind the Next.js
    // intercepting-route modal) still has its own "Workouts"/"Medicines"
    // nav tabs in the DOM.
    cy.get('[role="dialog"]').within(() => {
      cy.contains("Vital").should("be.visible");
      cy.contains("Workout").should("not.exist");
      cy.contains("Medicine").should("not.exist");
    });
  });

  it("should prevent duplicate workout entries", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("45");
    cy.get('input[placeholder="300"]').type("400");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("60");
    cy.get('input[placeholder="300"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Duplicate Record").should("be.visible");
    // The add form is a full page: leave it with the Back button.
    cy.get('[data-cy="dialog-back-button"]').click();
  });

  it("should pre-fill existing medicine fields when editing", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.contains("Medicines").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/medicine/add");

    cy.get('input[placeholder="Vitamin D"]').type("Vitamin D");
    cy.get('input[placeholder="500"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");

    cy.contains("Medicines").click();
    cy.contains("Vitamin D").should("be.visible");

    cy.get('[aria-label="Edit Vitamin D"]').click();
    cy.url().should("include", "/health/medicine/edit/");
    cy.contains("Edit Medicine").should("be.visible");
    cy.get('input[placeholder="Vitamin D"]').should("have.value", "Vitamin D");
    cy.get('input[placeholder="500"]').should("have.value", "500");
  });

  it("can add, edit, and delete a vital entry through the UI", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");
    cy.get('input[name="metricValue"]').type("8000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");

    cy.contains("Steps").should("be.visible");
    cy.contains("8,000").should("be.visible");

    cy.get('[data-cy="vital-edit-button"]').first().click();
    cy.url().should("include", "/health/vital/edit/");
    cy.contains("Edit Vital").should("be.visible");
    cy.get('input[name="metricValue"]').should("have.value", "8000");
    cy.get('input[name="metricValue"]').clear().type("9500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "edit");
    cy.contains("Vital updated").should("be.visible");
    cy.contains("9,500").should("be.visible");

    cy.get('[data-cy="vital-delete-button"]').first().click();
    cy.contains("Delete entry?").should("be.visible");
    cy.get('[data-cy="vital-confirm-delete"]').click();
    cy.contains("Entry deleted").should("be.visible");
    cy.contains("9,500").should("not.exist");
  });
});
