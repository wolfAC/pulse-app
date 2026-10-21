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
    cy.contains("Dashboard").should("be.visible");

    cy.get('[aria-label="Hold to switch context"]').trigger("mousedown");
    cy.wait(600);
    cy.contains("Personal").should("be.visible").click();

    cy.contains("Personal mode").should("be.visible");
  });

  it("opens and closes the context menu via keyboard", () => {
    cy.contains("Dashboard").should("be.visible");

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
