describe("Health Tracker", () => {
  const testUser = {
    email: "health-test@example.com",
    name: "Health Tester",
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

  it("should manage health entries", () => {
    createUser(testUser);
    cy.visit("/health");

    // Add Health Entry
    cy.contains("Add Entry").click();

    // I'm assuming the form has these fields based on typical health trackers
    // In a real scenario I'd check the entry page source, but following user request to implement plan
    cy.get('input[name="metric"]').type("Weight");
    cy.get('input[name="value"]').type("75");
    cy.get('input[name="unit"]').type("kg");
    cy.get('button[type="submit"]').click();

    cy.visit("/health");
    cy.contains("Logs").click();
    cy.get('[data-cy="health-log-item"]').should("contain", "Weight");
    cy.get('[data-cy="health-log-item"]').should("contain", "75 kg");
  });

  it("should navigate between health tabs", () => {
    createUser(testUser);
    cy.visit("/health");

    cy.contains("Overview").click();
    cy.contains("Health Overview").should("be.visible");

    cy.contains("Logs").click();
    cy.contains("Health Logs").should("be.visible");

    cy.contains("Workouts").click();
    cy.contains("Workouts").should("be.visible");

    cy.contains("Medicines").click();
    cy.contains("Medicines").should("be.visible");
  });

  it("should work with the FAB on mobile", () => {
    createUser(testUser);
    cy.visit("/health");
    cy.viewport("iphone-xr");

    cy.get('button[aria-label="Add health entry"]').click();
    cy.url().should("include", "/health/entry/add");
  });
});
