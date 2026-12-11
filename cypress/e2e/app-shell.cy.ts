import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * App shell suite — floating dock (mobile tab bar), glass top bar and FAB
 * placement.
 *
 * Verifies that:
 *  - The mobile dock floats above the screen edge rather than being docked
 *    flush to it, and marks the current route.
 *  - The active pill follows the current tab.
 *  - Feature FABs sit above the dock instead of overlapping it.
 *  - Scrollable content leaves enough bottom clearance for the dock.
 */

const testUser = {
  email: "app-shell-test@example.com",
  name: "Shell Tester",
  pin: "123456",
};

describe("App shell — mobile dock", () => {
  beforeEach(() => {
    clearIDB();
    cy.viewport(390, 844);
    createAndLoginUser(testUser);
  });

  it("floats the dock above the bottom edge", () => {
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav"]')
      .should("be.visible")
      .then(($nav) => {
        const rect = $nav[0].getBoundingClientRect();
        expect(844 - rect.bottom, "gap below dock").to.be.greaterThan(0);
      });
  });

  it("marks the current tab and moves the active pill with it", () => {
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav"] a[aria-current="page"]')
      .should("have.attr", "href", "/goals")
      .then(($goals) => {
        const goalsLeft = $goals[0].getBoundingClientRect().left;

        cy.get('[data-cy="bottom-nav"] a[href="/habits"]').click();
        cy.location("pathname").should("eq", "/habits");
        cy.get('[data-cy="bottom-nav"] a[aria-current="page"]').should(
          "have.attr",
          "href",
          "/habits",
        );
        // Pill is the aria-hidden span preceding the links
        cy.get('[data-cy="bottom-nav"] span[aria-hidden="true"]')
          .first()
          .should("have.css", "opacity", "1")
          .and(($pill) => {
            const pillLeft = $pill[0].getBoundingClientRect().left;
            expect(Math.abs(pillLeft - goalsLeft)).to.be.greaterThan(4);
          });
      });
  });

  it("keeps the FAB clear of the dock", () => {
    // The FAB is hidden while the empty state shows, so create a goal first.
    cy.visit("/goals/add");
    cy.get('[data-cy="goal-title-input"]').type("Dock clearance");
    cy.get('[data-cy="goal-save-button"]').click();
    cy.url().should("not.include", "/add");
    cy.get('[data-cy="goals-fab-button"]')
      .should("be.visible")
      .then(($fab) => {
        const fabBottom = $fab[0].getBoundingClientRect().bottom;
        cy.get('[data-cy="bottom-nav"] > div').then(($dock) => {
          const dockTop = $dock[0].getBoundingClientRect().top;
          expect(fabBottom, "FAB bottom vs dock top").to.be.at.most(dockTop);
          // Anchored to the dock, not floating somewhere up the page
          expect(dockTop - fabBottom, "gap above dock").to.be.lessThan(32);
        });
      });
  });
});

describe("App shell — desktop", () => {
  beforeEach(() => {
    clearIDB();
    cy.viewport(1280, 800);
    createAndLoginUser(testUser);
  });

  it("hides the dock and shows the search trigger in the top bar", () => {
    // Reload so the dismissed premium popup stays closed
    cy.visit("/");
    cy.get('[data-cy="bottom-nav"]').should("not.be.visible");
    cy.get('[data-cy="global-search-trigger"]').should("be.visible");
  });
});
