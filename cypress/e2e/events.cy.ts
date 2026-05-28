describe("Events Tracker", () => {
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

  it("should manage events", () => {
    createUser(testUser);
    cy.visit("/events");

    // Add Event
    cy.contains("Add Event").click();

    cy.get('input[name="title"]').type("Graduation");
    cy.get('textarea[name="description"]').type("College graduation ceremony");
    cy.get('input[name="date"]').type("2026-06-15");
    cy.get('select[name="category"]').select("Academic");
    cy.get('input[name="tags"]').type("achievement, milestone");
    cy.get('button[type="submit"]').click();

    cy.visit("/events");
    cy.contains("Graduation").should("be.visible");

    // Search Event
    cy.get('input[placeholder*="Search"]').type("Graduation");
    cy.contains("Graduation").should("be.visible");
    cy.get('input[placeholder*="Search"]').clear();

    // Edit Event
    cy.contains("Graduation").click(); // Assuming clicking item opens edit or has an edit button
    cy.get('input[name="title"]').clear().type("Updated Graduation");
    cy.get('button[type="submit"]').click();
    cy.contains("Updated Graduation").should("be.visible");

    // Delete Event
    cy.get('button').contains("Delete").click(); // Assuming a delete button is visible
    cy.get('button').contains("Confirm").click(); // Assuming confirmation
    cy.contains("Updated Graduation").should("not.exist");
  });

  it("should navigate correctly on mobile", () => {
    createUser(testUser);
    cy.visit("/events");
    cy.viewport("iphone-xr");

    cy.get('button[aria-label="Add Event"]').click();
    cy.url().should("include", "/events/event/add");
  });
});
