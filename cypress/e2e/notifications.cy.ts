describe("Notifications Center", () => {
  const testUser = {
    email: "notify-test@example.com",
    name: "Notify Tester",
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

  it("should manage notifications", () => {
    createUser(testUser);
    cy.visit("/notifications");

    // Trigger a test notification via empty state if no notifications exist
    cy.contains("Create Test Notification").click();
    cy.contains("Test Notification").should("be.visible");
    cy.contains("This is a test of the notification system!").should("be.visible");

    // Test filtering
    cy.get('input[placeholder*="Search"]').type("Test");
    cy.contains("Test Notification").should("be.visible");
    cy.get('input[placeholder*="Search"]').clear();

    // Test mark as read
    cy.contains("Mark as read").click();
    cy.contains("unread").should("not.exist");

    // Test delete
    cy.get('button').contains("Delete").click();
    cy.contains("Test Notification").should("not.exist");
  });

  it("should mark all notifications as read", () => {
    createUser(testUser);
    cy.visit("/notifications");

    // Create multiple test notifications
    for (let i = 0; i < 3; i++) {
      cy.contains("Create Test Notification").click();
    }
    cy.contains("unread").should("be.visible");

    cy.contains("Mark all as read").click();
    cy.contains("unread").should("not.exist");
  });
});
