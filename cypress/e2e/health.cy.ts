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
  });

  it("should show validation error for saving with empty metric value", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");

    // Trigger onChange so the form validates and the submit button becomes enabled,
    // then clear the field to keep it empty for the validation-error test
    cy.get('input[name="metricValue"]').type("x").clear();
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Validation Error").should("be.visible");

    cy.contains("Cancel").click({ force: true });
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should add a vital entry (steps)", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/vital/add");

    cy.get('input[name="metricValue"]').type("8000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should prevent duplicate vital entries for the same date", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("8000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[name="metricValue"]').type("9000");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("Cancel").click({ force: true });
  });

  it("should add a workout entry", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/workout/add");

    // "Running" is already the default workout type — no combobox interaction needed
    cy.get('input[placeholder="e.g. Morning Run"]').type("Morning Run");
    cy.get('input[placeholder="45"]').type("30");
    cy.get('input[placeholder="300"]').type("250");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });

  it("should prevent duplicate workout entries", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Workouts").click();

    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="e.g. Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("45");
    cy.get('input[placeholder="300"]').type("400");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.url().should("not.include", "add");

    cy.contains("Workouts").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.get('input[placeholder="e.g. Morning Run"]').type("Lunch Run");
    cy.get('input[placeholder="45"]').type("60");
    cy.get('input[placeholder="300"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("Cancel").click({ force: true });
  });

  it("should add a medicine", () => {
    createAndLoginUser(testUser);
    cy.visit("/health");

    cy.contains("Medicines").click();
    cy.get('[data-cy="health-add-button"]').click();
    cy.url().should("include", "/health/medicine/add");

    cy.get('input[placeholder="e.g. Vitamin D"]').type("Vitamin D");
    cy.get('input[placeholder="e.g. 500"]').type("500");
    cy.get('[data-cy="health-submit-button"]').should("not.be.disabled").click();

    cy.url().should("include", "/health");
    cy.url().should("not.include", "add");
  });
});
