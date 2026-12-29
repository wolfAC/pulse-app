// An address without a page: the two plates of login, and a way back. (Signed out, every address leads to Welcome.)
import { clearIDB, createAndLoginUser } from "../support/constants";

describe("An address that leads nowhere", () => {
  it("says so and offers the way home", () => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    createAndLoginUser({ email: "lost@example.com", name: "Lost Tester", pin: "123456" });

    cy.visit("/no-such-page", { failOnStatusCode: false });
    cy.get('[data-cy="not-found-title"]', { timeout: 30000 }).should("be.visible").and("have.text", "Nothing here");
    cy.get('[data-cy="not-found-home"]').click();
    cy.location("pathname", { timeout: 30000 }).should("eq", "/");
  });
});
