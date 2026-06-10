describe("Habits Management", () => {
  const testUser = {
    email: "habits-test@example.com",
    name: "Habits Tester",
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

  it("should create a daily habit", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Daily Reading");

    // Shadcn Select interaction
    cy.contains("Select frequency").click();
    cy.contains("Daily").click();

    cy.get('[data-cy="habit-submit-button"]').click();

    cy.get('h3').should("contain", "Daily Reading");
  });

  it("should create a custom frequency habit (Mon/Wed/Fri)", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Gym Session");

    cy.contains("Select frequency").click();
    cy.contains("Custom Days").click();

    // Use text to find the day and then click the checkbox
    cy.contains("Mon").parent().find('input[type="checkbox"]').check();
    cy.contains("Wed").parent().find('input[type="checkbox"]').check();
    cy.contains("Fri").parent().find('input[type="checkbox"]').check();

    cy.get('[data-cy="habit-submit-button"]').click();

    cy.get('h3').should("contain", "Gym Session");
  });

  it("should check in to a habit for today and verify streak increments", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Water Intake");
    cy.get('[data-cy="habit-submit-button"]').click();

    // Check for initial streak (likely 0)
    cy.contains("0 day streak").should("be.visible");

    // Check in (click the check-in button on the first habit card)
    // HabitCheckInButton uses a Button with an icon/text based on state
    cy.contains("Check In").first().click();

    // Verify streak becomes 1
    cy.contains("1 day streak").should("be.visible");
    cy.contains("Done").should("be.visible");
  });

  it("should archive a habit and verify it moves to archived list", () => {
    createUser(testUser);
    cy.visit("/habits");

    cy.get('[data-cy="habits-add-button"]').click();
    cy.get('[data-cy="habit-name-input"]').type("Old Habit");
    cy.get('[data-cy="habit-submit-button"]').click();

    // Open edit dialog
    cy.get('button').filter(':has(svg[data-lucide="pencil"])').first().click();

    // Toggle archive
    cy.contains("Archive Habit").parent().find('input[type="checkbox"]').check();

    cy.get('[data-cy="habit-submit-button"]').click();

    // Verify it's under "Archived" section
    cy.contains("Archived").should("be.visible");
    cy.get('div').contains("Old Habit").should("be.visible");

    // Verify it's not in "Today's Habits" if it's the only one
    cy.get('h2').contains("Today's Habits").next().should("not.contain", "Old Habit");
  });
});
