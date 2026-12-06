import { clearIDB } from "../support/constants";

describe("Welcome Screen", () => {
  beforeEach(() => {
    clearIDB();
  });

  it("sends a fresh device to the welcome screen", () => {
    cy.visit("/");
    cy.url().should("include", "/welcome");
    cy.contains('[data-slot="card-title"]', "Welcome").should("be.visible");
  });

  it("shows Login and Register and routes to each", () => {
    cy.visit("/welcome");
    cy.get('[data-cy="welcome-login-button"]').should("contain", "Login");
    cy.get('[data-cy="welcome-register-button"]').should("contain", "Register");

    cy.get('[data-cy="welcome-register-button"]').click();
    cy.url().should("include", "/onboarding");

    cy.visit("/welcome");
    cy.get('[data-cy="welcome-login-button"]').click();
    cy.url().should("include", "/login");
  });
});
