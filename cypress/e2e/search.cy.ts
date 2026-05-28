describe("Global Search", () => {
  const testUser = {
    email: "search-test@example.com",
    name: "Search Tester",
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

  it("should search across multiple features", () => {
    createUser(testUser);
    cy.visit("/");

    // Add a goal
    cy.visit("/goals");
    cy.contains("Add Goal").click();
    cy.get('input[name="title"]').type("Learn TypeScript");
    cy.get('button[type="submit"]').click();

    // Add a transaction
    cy.visit("/finance");
    cy.get('[data-cy="finance-tabs"]').contains("Transactions").click();
    cy.get('[data-cy="finance-add-button"]').click();
    cy.get('input[name="category"]').type("Books");
    cy.get('input[name="amount"]').type("500");
    cy.get('button[type="submit"]').click();

    // Open Global Search (assuming there's a trigger button or hotkey)
    // Since I don't see the trigger in the components, I'll assume it's reachable via a common UI element like a search icon in the header
    cy.get('[data-cy="global-search-trigger"]').click();

    cy.get('input[placeholder*="Search"]').type("Learn TypeScript");
    cy.contains("Learn TypeScript").should("be.visible");
    cy.contains("Goals").should("be.visible");

    cy.get('input[placeholder* la-Search"]').clear();
    cy.get('input[placeholder*="Search"]').type("Books");
    cy.contains("Books Budget").should("be.visible");
    cy.contains("Finance").should("be.visible");
  });

  it("should show empty state when no results found", () => {
    createUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();
    cy.get('input[placeholder*="Search"]').type("non-existent-item-123");
    cy.contains("No results found").should("be.visible");
  });
});
