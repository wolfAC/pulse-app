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

  it("should find a learning item by author even though the title doesn't mention it", () => {
    createAndLoginUser(testUser);

    cy.visit("/learning");
    cy.get("button").contains("Add Item").click();
    cy.get('[data-cy="learning-category-trigger"]').click();
    cy.get('[role="option"]').contains("Book").click();
    cy.get('input[placeholder="Advanced React Patterns"]').type("Clean Code");
    cy.get('input[placeholder="Author name"]').type("Robert C. Martin");
    cy.get('[data-cy="learning-save-button"]').click();

    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();
    cy.get('input[placeholder*="Search"]').type("Robert C. Martin");

    cy.get('[role="dialog"]').contains("Clean Code").should("be.visible");
    cy.get('[role="dialog"]').contains("Learning").should("be.visible");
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

  it("should bound keyboard navigation and Enter-to-select to the rendered rows when a category has more than 5 matches", () => {
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Seed 6 goals sharing a distinctive term so the "Goals" search category
    // exceeds the 5-per-category render cap — only rows 0-4 actually get a
    // DOM element (search-option-0..4), row "5" never renders.
    const titles = [
      "Zzzsearchgap One",
      "Zzzsearchgap Two",
      "Zzzsearchgap Three",
      "Zzzsearchgap Four",
      "Zzzsearchgap Five",
      "Zzzsearchgap Six",
    ];
    titles.forEach((title) => {
      cy.get('[data-cy="goals-create-button"]').click();
      cy.get('[data-cy="goal-title-input"]').type(title);
      cy.get('[data-cy="goal-save-button"]').click();
    });

    cy.visit("/");
    cy.get('[data-cy="global-search-trigger"]').click();
    cy.get('input[placeholder*="Search"]').type("Zzzsearchgap");

    // 6 goals match, but only the first 5 render as DOM rows.
    cy.get("#global-search-listbox").should("contain", "5 of 6");
    cy.get('#global-search-listbox [role="option"]').should("have.length", 5);
    cy.get('[id="search-option-5"]').should("not.exist");

    // Drive arrow-down well past the number of rendered rows (5).
    cy.get('input[placeholder*="Search"]').type(
      "{downarrow}{downarrow}{downarrow}{downarrow}{downarrow}{downarrow}{downarrow}{downarrow}",
    );

    // The active-descendant must stay pinned to the last REAL row (index 4)
    // — never advance to an id with no corresponding DOM element.
    cy.get('input[placeholder*="Search"]').should(
      "have.attr",
      "aria-activedescendant",
      "search-option-4",
    );
    cy.get("#search-option-4").should("have.attr", "aria-selected", "true");

    cy.get("#search-option-4")
      .invoke("text")
      .then((rowText) => {
        const highlightedTitle = titles.find((t) => rowText.includes(t));
        expect(
          highlightedTitle,
          "highlighted row text should match one of the seeded goal titles",
        ).to.exist;

        // Enter must activate exactly the item that was visibly highlighted
        // — not a 6th, unrendered result the user never saw highlighted.
        cy.get('input[placeholder*="Search"]').type("{enter}");

        cy.url().should("include", "/goals/edit/");
        cy.get('[data-cy="goal-title-input"]').should(
          "have.value",
          highlightedTitle,
        );
      });
  });

  it("on mobile, searches full-screen from the header input while keeping the header", () => {
    createAndLoginUser(testUser);
    cy.viewport("iphone-xr");

    cy.visit("/goals");
    cy.contains("button", "Add Goal").click();
    cy.get('[data-cy="goal-title-input"]').type("Learn TypeScript");
    cy.get('[data-cy="goal-save-button"]').click();

    cy.visit("/");
    // The header pill is the input itself
    cy.get('[data-cy="global-search-trigger"]').should("match", "input").click();
    cy.get('[data-cy="global-search-panel"]').should("be.visible");
    cy.get("header").should("be.visible");
    cy.get('[data-cy="global-search-close"]').should("be.visible");
    cy.get('[data-cy="global-search-panel"]').contains("Search everything").should("be.visible");
    cy.get('[data-cy="global-search-panel"]').should("not.contain", "Browse");

    // No separate input in the panel — typing happens in the header
    cy.get('[data-cy="global-search-panel"] input').should("not.exist");
    cy.get('[data-cy="global-search-trigger"]').type("Learn TypeScript");
    cy.get("#global-search-listbox").contains("Learn TypeScript").should("be.visible");
    cy.get('[data-cy="global-search-panel"]').contains("Goals").should("be.visible");

    cy.get('[data-cy="global-search-close"]').click();
    cy.get('[data-cy="global-search-panel"]').should("not.exist");
    cy.get('[data-cy="global-search-trigger"]').should("have.value", "");
  });
});
