import { clearIDB, createAndLoginUser } from "../support/constants";
import { selectFullDate } from "../support/date-picker";

/**
 * Responsive layout suite.
 *
 * Verifies that:
 *  - From md (768px) up the side plate shows and the dock is hidden.
 *  - On phones the dock (menu and add) shows and the side plate and header add
 *    button are hidden.
 *  - Validation + a full create flow still works on a mobile viewport.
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

// Pages with a header button on desktop and a plus in the dock on phones.
const FAB_FEATURES = [
  { route: "/finance", addButton: "finance-add-button", fab: "finance-fab-button" },
  { route: "/goals", addButton: "goals-add-button", fab: "goals-fab-button" },
  { route: "/performance", addButton: "performance-add-button", fab: "performance-fab-button" },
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
      it("shows the side plate and hides the dock on every route", () => {
        cy.viewport(device as Cypress.ViewportPreset);
        createAndLoginUser(testUser);

        APP_ROUTES.forEach((route) => {
          cy.visit(route);
          cy.get('[data-cy="side-nav"]').should("be.visible");
          cy.get('[data-cy="bottom-nav"]').should("not.be.visible");
        });
      });

      it("shows desktop header add buttons and hides the dock plus", () => {
        cy.viewport(device as Cypress.ViewportPreset);
        createAndLoginUser(testUser);

        FAB_FEATURES.forEach(({ route, addButton, fab }) => {
          cy.visit(route);
          cy.get(`[data-cy="${addButton}"]`).should("be.visible");
          cy.get(`[data-cy="${fab}"]`).should("not.be.visible");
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

  it("shows the dock and hides the side plate on every route", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);

    APP_ROUTES.forEach((route) => {
      cy.visit(route);
      cy.get('[data-cy="bottom-nav"]').should("be.visible");
      cy.get('[data-cy="open-menu"]').should("be.visible");
      cy.get('[data-cy="side-nav"]').should("not.be.visible");
    });
    cy.get('[data-cy="open-menu"]').click();
    cy.get('[data-cy="area-menu"] a[href="/"]').should("exist");
  });

  it("hides desktop header add buttons and keeps the plus in the dock", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);

    FAB_FEATURES.forEach(({ route, addButton, fab }) => {
      cy.visit(route);
      cy.get(`[data-cy="${fab}"]`).should("be.visible");
      cy.get(`[data-cy="${addButton}"]`).should("not.be.visible");
    });
  });

  it("validates input and prevents an invalid save from the goals FAB", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/goals");

    // Open the create dialog via the plus in the dock (navigates to /goals/add).
    cy.get('[data-cy="goals-fab-button"]').click();
    cy.url().should("include", "/goals/add");

    // Empty title → validation message + disabled save.
    cy.get('[data-cy="goal-title-input"]').should("be.visible").type(" ").clear();
    cy.get('[data-cy="goal-save-button"]').should("be.disabled");
    cy.get('[data-cy="goal-save-hint"]').should("be.visible");

    // The goal sheet has no Cancel button; dismiss it with Escape.
    cy.get("body").type("{esc}");
  });

  it("completes a full create flow on mobile and surfaces a success toast", () => {
    cy.viewport("iphone-xr");
    createAndLoginUser(testUser);
    cy.visit("/goals");

    cy.get('[data-cy="goals-fab-button"]').click();
    cy.get('[data-cy="goal-title-input"]').type("Mobile Flow Goal");
    selectFullDate('[data-cy="goal-due-date-input"]', "2026-12-31");
    cy.get('[data-cy="goal-save-button"]').should("not.be.disabled").click();

    // Feedback: success toast from the page handler.
    cy.contains("Goal added").should("be.visible");

    // Flow: the new goal is persisted and rendered.
    cy.contains("Mobile Flow Goal").should("be.visible");
  });
});
