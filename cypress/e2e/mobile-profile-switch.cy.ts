import { clearIDB, createAndLoginUser } from "../support/constants";

/** On phones the All / Personal / Work switch is in the area menu. */

const testUser = {
  email: "mobile-profile-switch@example.com",
  name: "Mobile Switch Tester",
  pin: "123456",
};

const openMenu = () => cy.get('[data-cy="open-menu"]').click();
const option = (value: string) => cy.get(`[data-cy="area-menu"] [data-cy="context-switch-${value}"]`);

describe("Mobile — context switch", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    cy.viewport("iphone-x");
    createAndLoginUser(testUser);
    cy.visit("/");
  });

  it("starts on All, switches, and remembers the choice without leaving the page", () => {
    openMenu();
    option("all").should("have.attr", "aria-checked", "true");
    option("work").click();
    option("work").should("have.attr", "aria-checked", "true");
    cy.location("pathname").should("eq", "/");

    // The menu has an address, so it is still open after the reload.
    cy.reload();
    option("work").should("have.attr", "aria-checked", "true");
  });
});
