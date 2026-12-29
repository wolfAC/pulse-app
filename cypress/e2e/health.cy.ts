import { actAsPremium } from "../support/assistant";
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

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.url().should("include", "/health");

    cy.get('[data-cy="page-tabs"]').contains("Medicines").click();
    cy.url().should("include", "/health");

    cy.get('[data-cy="page-tabs"]').contains("Vitals").click();
    cy.url().should("include", "/health");

    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.url().should("include", "/health");
    cy.get('[data-cy="health-add-button"]').should("contain", "Add value");

    cy.get('[data-cy="page-tabs"]').contains("Vitals").click();
    cy.get('[data-cy="health-add-button"]').should("not.be.disabled");
  });

  it("opens the Analytics tab from a deep link, where Add logs a value", () => {
    createAndLoginUser(testUser);

    // Distinct code path from clicking the "Analytics" tab: the tab starts
    // active via the `?tab=` search param, not a click-driven state update.
    cy.visit("/health?tab=analytics");
    cy.url().should("include", "tab=analytics");
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");
  });

  it("keeps the plus in the dock on every tab on phones", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-fab-button"]').should("have.attr", "aria-label", "Add value");
    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="health-fab-button"]').should("have.attr", "aria-label", "Add workout");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.get('[data-cy="health-fab-button"]').should("be.visible");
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

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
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

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Evening Jog");
    cy.get('input[placeholder="45"]').type("20");
    cy.get('input[placeholder="300"]').type("150");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.contains("Evening Jog").should("be.visible");

    // The card title is the edit trigger (no pencil or actions menu).
    cy.get('[aria-label="Edit Evening Jog"]').click();

    cy.url({ timeout: 15000 }).should("include", "/health/workout/edit/");
    cy.contains("Change this workout").should("be.visible");
    cy.get('input[placeholder="Morning Run"]').should("have.value", "Evening Jog");
    cy.get('input[placeholder="45"]').should("have.value", "20");
    cy.get('input[placeholder="300"]').should("have.value", "150");

    cy.get('input[placeholder="45"]').clear().type("35");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("not.include", "edit");
    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="workout-card"]').contains("35 min").should("be.visible");
  });

  it("shows a workout as one row, with delete in its pop-up", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Ledger Run");
    cy.get('input[placeholder="45"]').type("30");
    cy.get('input[placeholder="300"]').type("200");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="workout-card"]').within(() => {
      cy.contains("30 min").should("be.visible");
      cy.get('[aria-label="Edit Ledger Run"]').click();
    });
    cy.contains("of that week’s time").should("be.visible");
    cy.get('[data-cy="workout-delete-button"]').click();
    cy.contains("Delete Ledger Run?").should("be.visible");
    cy.contains("button", "Keep it").click();
    cy.get('[data-cy="workout-delete-button"]').click();
    cy.get('[data-cy="workout-confirm-delete"]').click();
    cy.contains("Workout deleted").should("be.visible");
  });

  it("ticks a medicine off and back on the Medicines tab", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.get('[data-cy="page-tabs"]').contains("Medicines").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Vitamin D"]').type("Ledger Med");
    cy.get('input[placeholder="500"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.get('[data-cy="page-tabs"]').contains("Medicines").click();
    cy.get('[data-cy="medicine-card"]').within(() => {
      cy.contains("500 mg").should("be.visible");
      cy.get('[data-cy="medicine-toggle"]').should("have.attr", "aria-checked", "false").click();
      cy.get('[data-cy="medicine-toggle"]').should("have.attr", "aria-checked", "true");
    });
    cy.contains("Marked as taken").should("be.visible");
    cy.get('[data-cy="medicine-toggle"]').click().should("have.attr", "aria-checked", "false");
  });

  it("charts a logged value on Analytics", () => {
    createAndLoginUser(testUser);
    actAsPremium();
    cy.visit("/health");
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("7000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");
    cy.visit("/health");
    cy.get('[data-cy="page-tabs"]').contains("Analytics").click();
    cy.get('[data-cy="metric-card"]').should("have.length", 1).within(() => {
      cy.contains("Steps, in thousands").should("be.visible");
      cy.contains("7.0").should("be.visible");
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
      cy.contains("What did you measure?").should("be.visible");
      cy.contains("Workout").should("not.exist");
      cy.contains("Medicine").should("not.exist");
    });
  });

  it("should prevent duplicate workout entries", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("45");
    cy.get('input[placeholder="300"]').type("400");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.get('[data-cy="page-tabs"]').contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("60");
    cy.get('input[placeholder="300"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Duplicate Record").should("be.visible");
    cy.get('[data-cy="dialog-close-button"]').click();
    cy.url().should("not.include", "add");
  });

  it("should pre-fill existing medicine fields when editing", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");
    cy.get('[data-cy="page-tabs"]').contains("Medicines").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/medicine/add");

    cy.get('input[placeholder="Vitamin D"]').type("Vitamin D");
    cy.get('input[placeholder="500"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");

    cy.get('[data-cy="page-tabs"]').contains("Medicines").click();
    cy.get('[aria-label="Edit Vitamin D"]').should("be.visible").click();
    cy.url({ timeout: 15000 }).should("include", "/health/medicine/edit/");
    cy.contains("Change this medicine").should("be.visible");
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
    cy.contains("Change this value").should("be.visible");
    cy.get('input[name="metricValue"]').should("have.value", "8000");
    cy.get('input[name="metricValue"]').clear().type("9500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "edit");
    cy.contains("Vital updated").should("be.visible");
    cy.contains("9,500").should("be.visible");

    cy.get('[data-cy="vital-edit-button"]').first().click();
    cy.get('[data-cy="vital-delete-button"]').click();
    cy.contains("Delete entry?").should("be.visible");
    cy.get('[data-cy="vital-confirm-delete"]').click();
    cy.contains("Entry deleted").should("be.visible");
    cy.contains("9,500").should("not.exist");
  });
});
