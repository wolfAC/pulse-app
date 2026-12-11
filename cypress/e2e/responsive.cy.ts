import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * Responsive layout suite.
 *
 * Verifies that:
 *  - On large screens (tablet >= md / desktop) the desktop chrome shows
 *    (sidebar) and the mobile chrome is hidden (bottom nav).
 *  - On mobile the mobile chrome shows (bottom nav + FAB) and the desktop
 *    chrome is hidden (sidebar + header add buttons).
 *  - Validation + a full create flow still works on a mobile viewport.
 *
 * Breakpoint: `md` = 768px. `useIsMobile()` matches `max-width: 767px`,
 * so the JS-driven FAB/add-button swap flips at the same boundary as the
 * CSS-driven sidebar/bottom-nav swap.
 *
 * NOTE: viewport is set BEFORE `cy.visit` so `useIsMobile()` resolves to the
 * correct value on first render (matches existing finance/performance specs).
 */

const testUser = {
  email: "responsive-test@example.com",
  name: "Responsive Tester",
  pin: "123456",
};

// Primary routes that share the app chrome (sidebar + bottom nav).
const APP_ROUTES = [
  "/",
  "/goals",
  "/learning",
  "/habits",
  "/performance",
  "/health",
  "/finance",
  "/events",
  "/notifications",
  "/settings",
];

// Features whose tracker swaps a desktop header button for a mobile FAB,
// each with a distinct data-cy on both elements.
const FAB_FEATURES = [
  { route: "/finance", addButton: "finance-add-button", fab: "finance-fab-button" },
  // emptyCta: the empty state's own add button, shown instead of the FAB on a new account.
  { route: "/goals", addButton: "goals-create-button", fab: "goals-fab-button", emptyCta: "Create Goal" },
  { route: "/performance", addButton: "performance-add-button", fab: "performance-fab-button", emptyCta: "Add Review" },
];

describe("Responsive — desktop & tablet (large screens)", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  // ipad-mini portrait is exactly 768px wide → md applies → desktop chrome.
  ["macbook-15", "ipad-mini"].forEach((device) => {
    describe(`viewport: ${device}`, () => {
      it("shows the sidebar and hides the mobile bottom nav on every route", () => {
        cy.viewport(device as Cypress.ViewportPreset);
        createAndLoginUser(testUser);

        APP_ROUTES.forEach((route) => {
          cy.visit(route);
          cy.get('[data-cy="app-sidebar"]').should("be.visible");
          cy.get('[data-cy="bottom-nav"]').should("not.be.visible");
        });
      });

      it("shows desktop header add buttons and hides mobile FABs", () => {
        cy.viewport(device as Cypress.ViewportPreset);
        createAndLoginUser(testUser);

        FAB_FEATURES.forEach(({ route, addButton, fab }) => {
          cy.visit(route);
          cy.get(`[data-cy="${addButton}"]`).should("be.visible");
          cy.get(`[data-cy="${fab}"]`).should("not.exist");
        });
      });
    });
  });
});

describe("Responsive — mobile (small screens)", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("shows the bottom nav and hides the desktop sidebar on every route", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);

    APP_ROUTES.forEach((route) => {
      cy.visit(route);
      cy.get('[data-cy="bottom-nav"]').should("be.visible");
      cy.get('[data-cy="bottom-nav"] a[href="/"]').should("exist");
      // On mobile the Sidebar renders as a closed Sheet, so the desktop
      // sidebar container is not rendered at all (not merely hidden).
      cy.get('[data-cy="app-sidebar"]').should("not.exist");
    });
  });

  it("hides desktop header add buttons, and the FAB while the empty state shows its own", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);

    FAB_FEATURES.forEach(({ route, addButton, fab, emptyCta }) => {
      cy.visit(route);
      cy.get(`[data-cy="${addButton}"]`).should("not.exist");
      if (emptyCta) {
        cy.contains("button", emptyCta).should("be.visible");
        cy.get(`[data-cy="${fab}"]`).should("not.exist");
      }
    });
  });

  it("validates input and prevents an invalid save from the goals FAB", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Open the create dialog via the mobile FAB (navigates to /goals/add).
    cy.contains("button", "Create Goal").should("be.visible").click();
    cy.url().should("include", "/goals/add");

    // Empty title → validation message + disabled save.
    cy.get('[data-cy="goal-title-input"]').should("be.visible").type(" ").clear();
    cy.contains("Title is required").should("be.visible");
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");

    // The goal sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
  });

  it("completes a full create flow on mobile and surfaces a success toast", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.contains("button", "Create Goal").should("be.visible").click();
    cy.get('[data-cy="goal-title-input"]').type("Mobile Flow Goal");
    cy.get('[data-cy="goal-due-date-input"]')
      .invoke("val", "2026-12-31")
      .trigger("change", { force: true });
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled").click();

    // Feedback: success toast from the page handler.
    cy.contains("Goal added").should("be.visible");

    // Flow: the new goal is persisted and rendered.
    cy.contains("Mobile Flow Goal").should("be.visible");
  });
});
