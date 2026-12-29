import { patchPrefs } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * App shell suite — the dock on phones (menu button and add button), the area
 * menu, and the side plate on desktop.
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

  it("names the current area and moves to another through the menu", () => {
    cy.visit("/goals");
    cy.get('[data-cy="open-menu"]').should("contain", "Goals").click();
    cy.get('[data-cy="area-menu"] a[aria-current="page"]').should("have.attr", "href", "/goals");
    // The open area is wide, the one beside it (Home) makes room.
    cy.get('[data-cy="area-menu"]').should(($menu) => {
      const width = (href: string) => $menu.find(`a[href="${href}"]`).get(0).getBoundingClientRect().width;
      expect(width("/goals") / width("/")).to.be.greaterThan(1.4);
    });
    cy.get('[data-cy="area-menu"] a[href="/habits"]').click();
    cy.location("pathname").should("eq", "/habits");
    cy.get('[data-cy="area-menu"]').should("not.exist");
    cy.get('[data-cy="open-menu"]').should("contain", "Habits");
  });

  it("reaches the Assistant from the menu, also with a saved custom area order", () => {
    patchPrefs({ navItemOrder: ["/", "/assistant", "/goals", "/finance"] });
    cy.visit("/goals");
    cy.get('[data-cy="open-menu"]').click();
    cy.get('[data-cy="area-menu"] a[href="/assistant"]').should("have.length", 1).click();
    cy.location("pathname").should("eq", "/assistant");
  });

  it("keeps the add button in the dock, beside the menu button", () => {
    cy.visit("/goals");
    cy.get('[data-cy="bottom-nav"] [data-cy="goals-fab-button"]')
      .should("be.visible")
      .then(($add) => {
        const add = $add[0].getBoundingClientRect();
        cy.get('[data-cy="open-menu"]').then(($menu) => {
          const menu = $menu[0].getBoundingClientRect();
          expect(add.top, "same row").to.be.closeTo(menu.top, 2);
          expect(add.right, "add is at the right end").to.be.greaterThan(menu.right);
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
    cy.get('[data-cy="side-nav"]').should("be.visible");
    cy.get('[data-cy="global-search-trigger"]').should("be.visible");
  });
});
