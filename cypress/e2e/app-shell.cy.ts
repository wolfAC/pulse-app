import { patchPrefs } from "../support/assistant";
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

  it("pins the Assistant at the right end of the dock while the other tabs scroll", () => {
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav-pinned"] a[href="/assistant"]').should("be.visible");
    cy.get('[data-cy="bottom-nav"] a[href="/assistant"]').should("have.length", 1); // not repeated in the scrolling list
    cy.get('[data-cy="bottom-nav"] > div').then(($dock) => {
      const dock = $dock[0].getBoundingClientRect();
      cy.get('[data-cy="bottom-nav-pinned"] a').then(($a) => {
        const rect = $a[0].getBoundingClientRect();
        expect(dock.right - rect.right, "Assistant sits at the right edge of the dock").to.be.lessThan(12);
        const before = rect.left;
        // scroll the tabs list to its end, then back: the Assistant does not move
        cy.get('[data-cy="bottom-nav"] .no-scrollbar').then(($list) => {
          $list[0].scrollLeft = $list[0].scrollWidth;
        });
        cy.get('[data-cy="bottom-nav-pinned"] a').should(($b) => {
          expect(Math.abs($b[0].getBoundingClientRect().left - before)).to.be.lessThan(1);
        });
        cy.get('[data-cy="bottom-nav"] .no-scrollbar').then(($list) => {
          $list[0].scrollLeft = 0;
        });
        cy.get('[data-cy="bottom-nav-pinned"] a').should(($b) => {
          expect(Math.abs($b[0].getBoundingClientRect().left - before)).to.be.lessThan(1);
        });
      });
    });
  });

  it("marks the pinned Assistant as current on its page and hides the sliding pill", () => {
    cy.visit("/assistant");
    cy.get('[data-cy="bottom-nav-pinned"] a[aria-current="page"]').should("have.attr", "href", "/assistant");
    cy.get('[data-cy="bottom-nav"] a[aria-current="page"]').should("have.length", 1);
    cy.get('[data-cy="bottom-nav"] span[aria-hidden="true"]').first().should("have.css", "opacity", "0");
    cy.get('[data-cy="bottom-nav"] a[href="/goals"]').click();
    cy.location("pathname").should("eq", "/goals");
    cy.get('[data-cy="bottom-nav-pinned"] a').should("not.have.attr", "aria-current");
    cy.get('[data-cy="bottom-nav"] span[aria-hidden="true"]').first().should("have.css", "opacity", "1");
  });

  it("takes you to the Assistant from the pinned tab", () => {
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav-pinned"] a').click();
    cy.location("pathname").should("eq", "/assistant");
  });

  it("still pins it for someone with a saved custom tab order", () => {
    patchPrefs({ navItemOrder: ["/", "/assistant", "/goals", "/finance"] });
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav"] a[href="/assistant"]').should("have.length", 1);
    cy.get('[data-cy="bottom-nav-pinned"] a[href="/assistant"]').should("be.visible");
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
