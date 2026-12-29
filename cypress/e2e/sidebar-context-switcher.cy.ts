import { clearIDB, createAndLoginUser } from "../support/constants";

/** The side plate of a desktop: logo, areas, and the All / Personal / Work switch. */

const testUser = {
  email: "sidebar-context-test@example.com",
  name: "Sidebar Context Tester",
  pin: "123456",
};

const option = (value: string) => cy.get(`[data-cy="side-nav"] [data-cy="context-switch-${value}"]`);

describe("Side plate — context switch", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    cy.viewport("macbook-15");
    createAndLoginUser(testUser);
    cy.visit("/");
  });

  it("renders without nested buttons", () => {
    cy.get('[data-cy="side-nav"] button').each(($button) => {
      cy.wrap($button).find("button").should("not.exist");
    });
  });

  it("shows the logo mark, the name and the selected context", () => {
    cy.get('[data-cy="sidebar-logo"] svg').should("be.visible");
    cy.get('[data-cy="sidebar-wordmark"]').should("be.visible").and("have.text", "zenso");
    option("all").should("have.attr", "aria-checked", "true");
  });

  it("switches the active context", () => {
    option("personal").click();
    option("personal").should("have.attr", "aria-checked", "true");
    option("all").should("have.attr", "aria-checked", "false");
  });

  it("switches from the keyboard with the arrow keys", () => {
    option("all").focus().trigger("keydown", { key: "ArrowRight" });
    option("personal").should("have.focus").and("have.attr", "aria-checked", "true");
  });
});
