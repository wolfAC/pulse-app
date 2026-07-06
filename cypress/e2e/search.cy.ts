import { clearIDB, createAndLoginUser } from "../support/constants";
describe("Global Search", () => {
  const testUser = {
    email: "search-test@example.com",
    name: "Search Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should search across multiple features", () => {
    createAndLoginUser(testUser);

    // Add a goal
    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    cy.get('[data-cy="goal-save-button"]').click();

    // Open Global Search
    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();

    cy.get('input[placeholder*="Search"]').type("Learn TypeScript");
    cy.get('[role="dialog"]').contains("Learn TypeScript").should("be.visible");
    cy.get('[role="dialog"]').contains("Goals").should("be.visible");
  });

  it("should show empty state when no results found", () => {
    createAndLoginUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();
    cy.get('input[placeholder*="Search"]').type("non-existent-item-123");
    cy.contains("No results for").should("be.visible");
  });

  it("should close cleanly via the close button", () => {
    createAndLoginUser(testUser);
    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();
    cy.get('[role="dialog"]').should("be.visible");
    cy.get('[data-cy="global-search-close"]').click();
    cy.get('[role="dialog"]').should("not.exist");
  });

  it("should expose combobox/listbox ARIA semantics for screen readers", () => {
    createAndLoginUser(testUser);

    // Add a goal so there is at least one result to navigate to
    cy.visit("/goals");
    cy.get('[data-cy="goals-create-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();

    cy.get('input[placeholder*="Search"]')
      .should("have.attr", "role", "combobox")
      .and("have.attr", "aria-label", "Search")
      .and("have.attr", "aria-controls", "global-search-listbox");

    cy.get('input[placeholder*="Search"]').type("Learn TypeScript");

    // Results container is an accessible listbox with option rows
    cy.get("#global-search-listbox").should("have.attr", "role", "listbox");
    cy.get('#global-search-listbox [role="option"]')
      .first()
      .should("have.attr", "id", "search-option-0")
      .and("have.attr", "aria-selected", "true");

    // The input tracks the active option and reports the list as expanded
    cy.get('input[placeholder*="Search"]')
      .should("have.attr", "aria-expanded", "true")
      .and("have.attr", "aria-activedescendant", "search-option-0");
  });
});
