import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * Sidebar header / context switcher.
 *
 * Regression coverage for a hydration bug where the sidebar header rendered
 * as a <button> wrapping the context switcher's own <button> (invalid,
 * nested interactive HTML). The header must render as a non-interactive
 * container so its children remain the only interactive elements.
 */

const testUser = {
  email: "sidebar-context-test@example.com",
  name: "Sidebar Context Tester",
  pin: "123456",
};

describe("Sidebar — context switcher", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    cy.viewport("macbook-15");
    createAndLoginUser(testUser);
    cy.visit("/");
  });

  it("renders the sidebar header without nested buttons", () => {
    cy.get('[data-cy="app-sidebar"] button').each(($button) => {
      cy.wrap($button).find("button").should("not.exist");
    });
  });

  it("switches active context from the header label", () => {
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible");

    cy.get('[data-cy="context-switch-trigger"]').click();
    cy.get('[role="menuitemradio"]').contains("Personal").should("be.visible").click();

    cy.get('[data-cy="sidebar-context-pill"]').should("be.visible").and("contain", "Personal");
    cy.get('[data-cy="sidebar-dashboard-label"]').should("not.exist");
  });

  it("shows the logo p followed by \"ulse\" and the selected context", () => {
    // The logo's p (no tile) starts the wordmark, so together they read "Pulse".
    cy.get('[data-cy="sidebar-logo"] svg').should("be.visible");
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible").and("have.text", "ulse");
    cy.get('[data-cy="sidebar-context-pill"]').should("be.visible").and("have.text", "All");
    cy.get('[data-cy="sidebar-dashboard-label"]').should("not.exist");
  });

  it("opens and closes the context menu via keyboard", () => {
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible");

    const trigger = () => cy.get('[data-cy="context-switch-trigger"]');

    // Trigger exposes proper popup semantics, closed by default.
    trigger()
      .should("have.attr", "aria-haspopup", "menu")
      .and("have.attr", "aria-expanded", "false");

    // Click (or Enter/Space on the focused button) opens it.
    trigger().click();

    trigger().should("have.attr", "aria-expanded", "true");
    cy.get('[role="menu"]').should("be.visible");
    cy.get('[role="menuitemradio"]').should("have.length", 3);

    // Focus should have moved into the menu (onto the active item).
    cy.focused().should("have.attr", "role", "menuitemradio");

    // Escape closes the menu and returns focus to the trigger.
    cy.focused().trigger("keydown", { key: "Escape" });

    cy.get('[role="menu"]').should("not.exist");
    trigger().should("have.attr", "aria-expanded", "false");
    cy.focused().should("have.attr", "data-cy", "context-switch-trigger");
  });
});
