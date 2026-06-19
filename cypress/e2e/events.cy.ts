import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Events Management", () => {
  const testUser = {
    email: "events-test@example.com",
    name: "Events Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  function setDateInput(dataCy: string, value: string) {
    cy.get(`[data-cy="${dataCy}"]`).then(($el) => {
      const el = $el[0] as HTMLInputElement;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;
      if (nativeSetter) {
        nativeSetter.call(el, value);
      } else {
        el.value = value;
      }
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("should prevent creating duplicate events", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Conference 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("CONFERENCE 2026");
    setDateInput("event-start-date-input", "2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("This event already exists.").should("be.visible");
  });

  it("should create a new event with valid details", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    cy.get('[data-cy="event-title-input"]').type("Summer Festival");
    cy.get('[data-cy="event-description-input"]').type(
      "Annual summer celebration",
    );
    cy.get('[data-cy="event-category-select"]').click({ force: true });
    cy.get('[role="option"]').contains("Career").click({ force: true });
    setDateInput("event-start-date-input", "2026-07-15");
    setDateInput("event-end-date-input", "2026-07-16");
    cy.get('[data-cy="event-tags-input"]').type("family, party");

    cy.get('[data-cy="event-save-button"]').click();

    // Feedback: create success toast (non-duplicate branch)
    cy.contains("Event added").should("be.visible");
    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("Summer Festival").should("exist");
  });

  it("should disable save button and show errors when required fields are missing", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    cy.get('[data-cy="event-save-button"]').should("be.disabled");

    cy.get('[data-cy="event-title-input"]').type(" ").clear();
    cy.contains("Title is required").should("be.visible");
  });

  it("should show error when end date is before start date", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Date Test Event");
    setDateInput("event-start-date-input", "2026-12-31");
    setDateInput("event-end-date-input", "2026-12-01");

    cy.contains("End date cannot be before start date").should("be.visible");
    cy.get('[data-cy="event-save-button"]').should("be.disabled");
  });

  it("should edit an existing event", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Original Event");
    setDateInput("event-start-date-input", "2026-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    // 2026-05-01 is in the past — switch to All tab to see it
    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains(/^All/).click();
    cy.contains("Original Event").should("exist");
    cy.get('[data-cy="event-edit-trigger"]').first().scrollIntoView().click({ force: true });
    cy.get('[data-cy="event-title-input"]').clear().type("Updated Event");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Updated Event").should("exist");
  });

  it("should cancel adding an event", () => {
    createAndLoginUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Abandoned Event");
    cy.contains("Cancel").click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("Abandoned Event").should("not.exist");
  });
});
