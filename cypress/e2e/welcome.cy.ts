import { clearIDB } from "../support/constants";

describe("Welcome Screen", () => {
  beforeEach(() => {
    clearIDB();
  });

  it("sends a fresh device to the welcome screen", () => {
    cy.visit("/");
    cy.url().should("include", "/welcome");
    cy.contains("h1", "Your whole life, one calm dashboard.").should("be.visible");
  });

  it("renders the brand as a single logo with the mark and the name", () => {
    cy.visit("/welcome");
    // One "Zenso" image per visible lockup, so screen readers announce the name once.
    cy.get('svg[aria-label="Zenso"]:visible').should("have.length", 1);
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
