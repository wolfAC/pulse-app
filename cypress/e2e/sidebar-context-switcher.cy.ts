import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * Sidebar header / context switcher.
 *
 * Regression coverage for a hydration bug where the sidebar header rendered
 * as a <button> wrapping the context-logo-menu's own <button> (invalid,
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

  it("switches active context via the hold-to-open logo menu", () => {
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible");

    cy.get('[aria-label="Hold to switch context"]').trigger("mousedown");
    cy.wait(600);
    cy.contains("Personal").should("be.visible").click();

    cy.get('[data-cy="sidebar-context-pill"]').should("be.visible").and("contain", "Personal mode");
    // The mode pill takes the Dashboard label's place.
    cy.get('[data-cy="sidebar-dashboard-label"]').should("not.exist");
  });

  it("shows the logo p followed by \"ulse\" and a Dashboard label", () => {
    // The logo's p (no tile) starts the wordmark, so together they read "Pulse".
    cy.get('[aria-label="Hold to switch context"] svg').should("be.visible");
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible").and("have.text", "ulse");
    cy.get('[data-cy="sidebar-context-pill"]').should("not.exist");
    cy.get('[data-cy="sidebar-dashboard-label"]').should("be.visible").and("have.text", "Dashboard");
  });

  it("opens and closes the context menu via keyboard", () => {
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible");

    const trigger = () => cy.get('[aria-label="Hold to switch context"]');

    // Trigger exposes proper popup semantics, closed by default.
    trigger()
      .should("have.attr", "aria-haspopup", "menu")
      .and("have.attr", "aria-expanded", "false");

    // Focus the trigger and open the menu with Enter (no hold required).
    trigger().focus().trigger("keydown", { key: "Enter" });

    trigger().should("have.attr", "aria-expanded", "true");
    cy.get('[role="menu"]').should("be.visible");
    cy.get('[role="menuitem"]').should("have.length", 3);

    // Focus should have moved into the menu (onto the active item).
    cy.focused().should("have.attr", "role", "menuitem");

    // Escape closes the menu and returns focus to the trigger.
    cy.focused().trigger("keydown", { key: "Escape" });

    cy.get('[role="menu"]').should("not.exist");
    trigger().should("have.attr", "aria-expanded", "false");
    cy.focused().should("have.attr", "aria-label", "Hold to switch context");
  });
});
