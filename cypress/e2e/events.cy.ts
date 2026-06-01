describe("Events Management", () => {
  const testUser = {
    email: "events-test@example.com",
    name: "Events Tester",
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

  it("should prevent creating duplicate events", () => {
    createUser(testUser);
    cy.visit("/events");

    // Create first event
    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Conference 2026");
    cy.get('[data-cy="event-start-date-input"]').type("2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    // Try to create duplicate event
    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("CONFERENCE 2026");
    cy.get('[data-cy="event-start-date-input"]').type("2026-06-15");
    cy.get('[data-cy="event-save-button"]').click();

    // Verify duplicate toast
    cy.contains("Duplicate Record").should("be.visible");
    cy.contains("This event already exists.").should("be.visible");
  });

  it("should create a new event with valid details", () => {
    createUser(testUser);
    cy.visit("/events");

    // The FAB or desktop add button has a specific data-cy or text
    // In EventTracker.tsx: desktop button uses router.push("/events/event/add")
    cy.contains("Add Event").click();

    cy.get('[data-cy="event-title-input"]').type("New Year Celebration");
    cy.get('[data-cy="event-description-input"]').type(
      "Celebrating the start of the year",
    );
    cy.get('[data-cy="event-category-select"]').click();
    cy.contains("Personal").click();
    cy.get('[data-cy="event-start-date-input"]').type("2026-01-01");
    cy.get('[data-cy="event-end-date-input"]').type("2026-01-02");
    cy.get('[data-cy="event-tags-input"]').type("family, party");

    cy.get('[data-cy="event-save-button"]').click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("New Year Celebration").should("be.visible");
  });

  it("should disable save button and show errors when required fields are missing", () => {
    createUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();

    // Initial state: save button should be disabled if title/startDate are missing
    // (Note: startDate has a default value of today, so title is the main missing one)
    cy.get('[data-cy="event-save-button"]').should("be.disabled");

    // Clear title to trigger validation error
    cy.get('[data-cy="event-title-input"]').type(" ").clear();
    cy.contains("Title is required").should("be.visible");
  });

  it("should show error when end date is before start date", () => {
    createUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Date Test Event");
    cy.get('[data-cy="event-start-date-input"]').type("2026-12-31");
    cy.get('[data-cy="event-end-date-input"]').type("2026-12-01");

    cy.contains("End date cannot be before start date").should("be.visible");
    cy.get('[data-cy="event-save-button"]').should("be.disabled");
  });

  it("should edit an existing event", () => {
    createUser(testUser);
    cy.visit("/events");

    // Create first
    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Original Event");
    cy.get('[data-cy="event-start-date-input"]').type("2026-05-01");
    cy.get('[data-cy="event-save-button"]').click();

    // Edit: In EventTimeline, clicking the event opens the edit modal
    cy.contains("Original Event").click();
    cy.get('[data-cy="event-title-input"]').clear().type("Updated Event");
    cy.get('[data-cy="event-save-button"]').click();

    cy.contains("Updated Event").should("be.visible");
  });

  it("should cancel adding an event", () => {
    createUser(testUser);
    cy.visit("/events");

    cy.contains("Add Event").click();
    cy.get('[data-cy="event-title-input"]').type("Abandoned Event");
    cy.contains("Cancel").click();

    cy.url().should("eq", Cypress.config().baseUrl + "/events");
    cy.contains("Abandoned la").should("not.exist"); // typo in a previous turn, fixed to "Abandoned Event"
    cy.contains("Abandoned Event").should("not.exist");
  });
});
