import { clearIDB, createAndLoginUser } from "../support/constants";

/**
 * Mobile header — swipe the profile picture to rotate the active context
 * (All → Personal → Work → All). "All" shows no badge; Work/Personal show one.
 */

const testUser = {
  email: "mobile-profile-switch@example.com",
  name: "Mobile Switch Tester",
  pin: "123456",
};

const trigger = '[data-cy="mobile-profile-switch"]';

const swipe = (dy: number) =>
  cy
    .get(trigger)
    .trigger("pointerdown", { pointerId: 1, clientX: 200, clientY: 100, force: true })
    .trigger("pointermove", { pointerId: 1, clientX: 200, clientY: 100 + dy, force: true })
    .trigger("pointerup", { pointerId: 1, clientX: 200, clientY: 100 + dy, force: true });

describe("Mobile — profile context swipe", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    cy.viewport("iphone-x");
    createAndLoginUser(testUser);
    cy.visit("/");
  });

  it("starts on All with no badge", () => {
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: All");
    cy.get(`${trigger} span.absolute`).should("not.exist");
  });

  it("rotates All → Personal → Work → All on swipe down, and back on swipe up", () => {
    swipe(40);
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: Personal");
    cy.get(`${trigger} span.absolute`).should("exist");

    swipe(40);
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: Work");

    swipe(40);
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: All");
    cy.get(`${trigger} span.absolute`).should("not.exist");

    swipe(-40);
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: Work");
    cy.location("pathname").should("eq", "/");
  });

  it("rotates from the keyboard with ArrowDown", () => {
    cy.get(trigger).focus().type("{downArrow}");
    cy.get(trigger).should("have.attr", "aria-label").and("contain", "Context: Personal");
  });

  it("opens settings on a plain tap", () => {
    cy.get(trigger).click();
    cy.location("pathname").should("eq", "/settings");
  });
});
