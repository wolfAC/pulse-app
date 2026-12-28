import { clearIDB, createAndLoginUser, createProfile } from "../support/constants";

describe("Login Screen", () => {
  const testUser = {
    email: "test@example.com",
    name: "Test User",
    pin: "123456",
  };

  const secondUser = {
    email: "second@example.com",
    name: "Second User",
    pin: "654321",
  };

  beforeEach(() => {
    // Delete all app storage so no user data or session bleeds between tests
    clearIDB();
  });

  /** Opens login with these profiles on the device. */
  const openWith = (...users: (typeof testUser)[]) => {
    users.forEach(createProfile);
    cy.visit("/login");
  };

  // The field itself is invisible; the screen shows how far the PIN is.
  const typePin = (digits: string) => cy.get('[data-cy="login-pin-input"]').type(digits);
  const pressKeys = (digits: string) =>
    [...digits].forEach((digit) => cy.get(`[role="group"] button[aria-label="${digit}"]`).click());
  const digitsIn = (count: string) => cy.contains('[role="status"]', `${count} digits entered`).should("exist");
  const shouldBeIn = () => cy.url().should("eq", Cypress.config().baseUrl + "/");

  it("greets the profile and opens the app with the last digit of its PIN", () => {
    openWith(testUser);

    cy.contains("h1", testUser.name).should("be.visible");
    typePin(testUser.pin);
    shouldBeIn();
    // The plates part over the dashboard and are gone after that.
    cy.get("[data-cut]").should("not.exist");
  });

  it("takes the PIN from the keys on the screen", () => {
    openWith(testUser);

    pressKeys("129");
    digitsIn("3 of 6");
    cy.get('[role="group"] button[aria-label="Delete"]').click();
    digitsIn("2 of 6");
    pressKeys("3456");
    shouldBeIn();
  });

  it("leaves the phone's keyboard closed and still takes digits from a real one", () => {
    createProfile(testUser);
    cy.visit("/login", {
      onBeforeLoad(win) {
        const matchMedia = win.matchMedia.bind(win);
        win.matchMedia = (query) => matchMedia(query === "(pointer: coarse)" ? "all" : query);
      },
    });

    cy.contains("h1", testUser.name).should("be.visible");
    // A field that takes the focus by itself can keep the phone's keyboard open over the keys.
    cy.get('[data-cy="login-pin-input"]').should("not.be.focused");
    cy.get("body").type(testUser.pin);
    shouldBeIn();
  });

  it("follows the length of the profile's own PIN", () => {
    // Settings accepts a PIN of 4 to 6 digits.
    openWith({ ...testUser, pin: "4829" });

    typePin("48");
    digitsIn("2 of 4");
    typePin("29");
    shouldBeIn();
  });

  it("waits for the whole PIN", () => {
    openWith(testUser);

    typePin("123");
    digitsIn("3 of 6");
    cy.get('[data-cy="login-pin-error"]').should("not.exist");
    cy.url().should("include", "/login");
  });

  it("refuses a wrong PIN and lets the right one in after it", () => {
    openWith(testUser);

    typePin("000000");
    cy.get('[data-cy="login-pin-error"]').should("contain", "Incorrect PIN").and("have.attr", "role", "alert");
    cy.get('[data-cy="login-pin-input"]').should("have.value", "");

    // The message goes with the first new digit
    typePin("1");
    cy.get('[data-cy="login-pin-error"]').should("not.exist");
    typePin("23456");
    shouldBeIn();
  });

  it("lets someone choose between the profiles on the device", () => {
    openWith(testUser, secondUser);

    cy.get('[data-cy="login-email-select"]').select(secondUser.email);
    cy.get('[data-cy="login-email-select"]').should("have.value", secondUser.email);

    // The other profile's PIN doesn't open this one
    typePin(testUser.pin);
    cy.get('[data-cy="login-pin-error"]').should("contain", "Incorrect PIN");
    typePin(secondUser.pin);
    shouldBeIn();
  });

  it("points a profile without a PIN to Google", () => {
    openWith({ ...testUser, pin: "" });

    cy.contains("This profile has no PIN").should("be.visible");
    cy.get('[data-cy="google-signin-button"]').should("be.visible");
  });

  it("offers Google and Register when there is no profile on the device", () => {
    cy.contains("h1", "No profile on this device yet").should("be.visible");
    cy.get('[data-cy="login-pin-input"]').should("not.exist");
    cy.get('[data-cy="google-signin-button"]').should("contain", "Sign in with Google");

    cy.get('[data-cy="login-create-account-button"]').click();
    cy.url().should("include", "/onboarding");
  });

  it("should redirect to dashboard when already authenticated", () => {
    createAndLoginUser(testUser);

    // Revisit /login — should redirect back to dashboard immediately
    cy.visit("/login");
    shouldBeIn();
  });

  // The page asks Firebase for a pending Google redirect when it opens. With none pending
  // that must stay silent; it used to report auth/argument-error on every visit.
  it("should open without a Google sign-in error", () => {
    cy.visit("/login", {
      onBeforeLoad(win) {
        cy.spy(win.console, "error").as("consoleError");
      },
    });
    cy.contains("button", "Sign in with Google").should("be.visible");
    // The answer arrives a moment after the page has rendered.
    cy.wait(2000);
    cy.contains("Google sign-in failed").should("not.exist");
    cy.get("@consoleError").should("not.be.calledWithMatch", "Google redirect sign-in error");
  });

  it("should navigate to onboarding when 'Register' is clicked", () => {
    openWith(testUser);

    cy.contains("Register").click();
    cy.url().should("include", "/onboarding");
  });
});
