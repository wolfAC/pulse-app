import { clearIDB, createAndLoginUser, deviceTheme, patchPrefs } from "../support/constants";
describe("Settings", () => {
  const testUser = {
    email: "settings-test@example.com",
    name: "Settings Tester",
    pin: "123456",
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("should update profile information", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-name"]').click();
    cy.get('input[id="name"]').clear().type("Updated Name");
    cy.contains("button", "Save name").click();
    cy.contains("Saved").should("be.visible");
    cy.contains("Updated Name").should("be.visible");
  });

  it("should keep the email read-only", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-email"]').should("contain", testUser.email).find("input, button").should("not.exist");
    cy.get('[data-cy="settings-email"]').should("contain", testUser.email).find("button").should("not.exist");
  });

  it("should persist the Budget Alerts toggle across reloads", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "checked")
      .click();

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");

    cy.reload();

    cy.contains("label", "Budget alerts")
      .closest(".border-b")
      .find('[role="switch"]')
      .should("have.attr", "data-state", "unchecked");
  });

  it("should update security PIN", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-pin"]').click();
    cy.get('input[id="newPin"]').type("654321", { force: true });
    cy.get('[data-cy="pin-save"]').click();
    cy.get('input[id="confirmPin"]').type("654321", { force: true });
    cy.get('[data-cy="pin-save"]').click();
    cy.contains("Saved").should("be.visible");
    cy.get('input[id="confirmPin"]').should("not.exist");
  });

  it("should change appearance settings", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-currency"]').click();
    cy.contains('[role="option"]', "US Dollar").click();

    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[role="radiogroup"][aria-label="Colours"] button[title="Plum"]').as("plumSwatch");
    cy.get("@plumSwatch").click();
    cy.get("@plumSwatch").should("have.attr", "aria-checked", "true");
  });

  it("should handle data export/import", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-data"]').click();
    cy.get('[data-cy="settings-export"]').click();
    // Note: Cypress can't easily verify file downloads, but we can check if the click happened

    // Test Import Error (passing wrong file type or content)
    // This is tricky with file inputs in Cypress, typically requires cy.get('input').attachFile()
    // For now we verify the button is visible
    cy.get('[data-cy="settings-import"]').should("be.visible");
  });

  it("should sign out of the application", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="settings-sign-out"]').click();
    cy.contains("Sign out?").should("be.visible");
    cy.get('[role="alertdialog"]').contains("button", "Sign out").click();
    cy.url().should("include", "/login");
  });

  it("should tint the logo's lower half with the primary colour", () => {
    createAndLoginUser(testUser);
    cy.visit("/");

    const half = (index: number) => cy.get('[data-cy="sidebar-logo"] svg path').eq(index);
    half(0).should("have.attr", "fill").and("contain", "--brand-glyph");
    half(1).should("have.attr", "fill").and("contain", "--brand-accent");

    // On the upper plate --brand-accent is the lower colour of the pair, which theme.tsx sets on <html>.
    half(1)
      .invoke("css", "fill")
      .then((before) => {
        cy.document().then((doc) =>
          doc.documentElement.style.setProperty("--pair-bottom", "#7fd1a0"),
        );
        half(1).invoke("css", "fill").should("not.eq", before);
      });
  });

  it("should show the app version and the update and cache controls", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="app-version"]').scrollIntoView().invoke("text").should("match", /^v\d+\.\d+\.\d+/);
    cy.get('[data-cy="check-update-button"]').should("be.visible");
    cy.get('[data-cy="clear-cache-button"]').should("be.visible");
  });

  it("should report the result when checking for updates", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="check-update-button"]').scrollIntoView().click();
    // The test build has no service worker or desktop updater, so it reports
    // that updates aren't managed; a real build says "up to date" or offers one.
    cy.contains(/Updates aren't managed here|You're up to date|is ready/).should("be.visible");
  });

  it("should ask for confirmation before clearing the cache and keep data on cancel", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");

    cy.get('[data-cy="clear-cache-button"]').scrollIntoView().click();
    cy.contains("Clear the cache?").should("be.visible");
    cy.contains("Your data stays.").should("be.visible");
    cy.contains("button", "Leave it").click();
    cy.contains("Clear the cache?").should("not.exist");
    cy.get('[data-cy="settings-name"]').closest(".border-b").should("contain", testUser.name);
  });

  it("offers three sizes, and moves a saved Minimal to Compact", () => {
    createAndLoginUser(testUser);
    patchPrefs({ uiScale: "minimal" });
    cy.visit("/settings");
    cy.get('[data-cy="ui-scale"] [role="radio"]').should("have.length", 3).and("not.contain", "Minimal");
    cy.get('[data-cy="ui-scale-compact"]').should("have.attr", "data-state", "checked");
    cy.get("html").should("have.class", "ui-scale-compact");
  });

  it("gives buttons the same colour as the header after switching to Work", () => {
    createAndLoginUser(testUser);
    patchPrefs({ activeContext: "work", backgroundTint: "amoled" });
    cy.viewport(390, 844);
    cy.visit("/performance");
    cy.contains('[data-face="cut"]:visible', "Add review").find(".cut-l").then(($button) => {
      cy.get(".plate-dock-add").should(($top) => {
        expect(getComputedStyle($button[0]).backgroundColor).to.equal(getComputedStyle($top[0]).backgroundColor);
      });
    });
  });

  it("wears one pair of colours, on top and below, and keeps it after a reload", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");
    const pick = (pair: string, theme: "light" | "dark") => {
      cy.get('[data-cy="settings-colour"]', { timeout: 20000 }).click();
      cy.get(`[data-cy="theme-${theme}"]`).click();
      cy.get('[role="radiogroup"][aria-label="Colours"] [role="radio"]').should("have.length", 8);
      cy.get('[role="radiogroup"][aria-label="Colours"]').should("have.length", 1);
      cy.get(`[role="radio"][aria-label="${pair}"]`).click().should("have.attr", "aria-checked", "true");
      cy.go("back");
      cy.get(".plate-pop").should("not.exist");
    };
    const wears = (top: string, below: string) => {
      cy.get(".plate-upper").should("have.css", "background-color", top);
      cy.get("body").should("have.css", "background-color", below);
    };
    pick("Black and white", "light");
    wears("rgb(0, 0, 0)", "rgb(255, 255, 255)");
    pick("White and black", "dark");
    wears("rgb(255, 255, 255)", "rgb(0, 0, 0)");
    cy.reload();
    cy.get("html", { timeout: 20000 }).should("have.attr", "data-pair", "White and black");
    wears("rgb(255, 255, 255)", "rgb(0, 0, 0)");
    pick("Indigo", "light");
    wears("rgb(61, 79, 224)", "rgb(230, 234, 255)");
    pick("Mint", "dark");
    wears("rgb(147, 229, 195)", "rgb(11, 26, 21)");
    cy.get("html").should("have.class", "dark");
    // Light and dark each have their own colours, and the switch keeps the matching one.
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[role="radio"][aria-label="Indigo"]').should("not.exist");
    cy.get('[data-cy="theme-light"]').click();
    cy.get('[role="radio"][aria-label="Forest"]').should("have.attr", "aria-checked", "true");
    cy.get('[role="radio"][aria-label="Mint"]').should("not.exist");
    cy.get("body").should("have.css", "background-color", "rgb(241, 236, 218)");
    cy.get("html").should("not.have.class", "dark");
  });

  it("wears two colours of one's own, and keeps them while another pair is worn", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");
    const wears = (top: string, below: string) => {
      cy.get(".plate-upper").should("have.css", "background-color", top);
      cy.get("body").should("have.css", "background-color", below);
    };
    cy.get('[data-cy="settings-colour"]', { timeout: 20000 }).click();
    cy.get('[data-cy="colour-custom"]').click();
    cy.get('[data-cy="colour-code"]').clear().type("FFD400");
    cy.get('[data-cy="custom-part-below"]').click();
    cy.get('[data-cy="colour-code"]').clear().type("102040");
    cy.get('[data-cy="custom-hint"]').should("not.exist");
    cy.get("html").should("have.attr", "data-pair", "Custom").and("have.class", "dark").and("have.attr", "data-top", "light");
    // The field changes it too.
    cy.get('[data-cy="colour-shade"]').click("topLeft");
    cy.get("html").should("not.have.class", "dark");
    cy.get('[data-cy="custom-hint"]').should("contain", "almost the same");
    cy.get('[data-cy="colour-code"]').clear().type("102040");
    cy.go("back");
    cy.get(".plate-pop").should("not.exist");
    wears("rgb(255, 212, 0)", "rgb(16, 32, 64)");
    cy.reload();
    cy.contains("span", /^Custom$/, { timeout: 20000 }).scrollIntoView().should("be.visible");
    wears("rgb(255, 212, 0)", "rgb(16, 32, 64)");
    // Another pair, and back to the same two.
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[role="radio"][aria-label="Mint"]').click();
    cy.get("body").should("have.css", "background-color", "rgb(11, 26, 21)");
    cy.get('[data-cy="colour-custom"]').click();
    cy.get("body").should("have.css", "background-color", "rgb(16, 32, 64)");
  });

  it("on Android, lets the app icon follow the colours, but only when switched on", () => {
    createAndLoginUser(testUser);
    const looks: string[] = [];
    const open = (native: boolean) => {
      cy.visit("/settings", { onBeforeLoad: (win) => { if (native) Object.assign(win, { PulseNative: { setAppLook: (key: string) => looks.push(key) } }); } });
      cy.get('[data-cy="settings-colour"]', { timeout: 20000 }).click();
      cy.get('[role="radio"][aria-label="Forest"]').click();
    };
    open(false);
    cy.get('[data-cy="icon-follows"]').should("not.exist");
    open(true);
    cy.get('[data-cy="icon-follows"]').scrollIntoView().should("have.attr", "aria-checked", "false");
    cy.wrap(looks).should((all) => expect(all.at(-1)).to.equal(""));
    cy.get('[data-cy="icon-follows"]').click().should("have.attr", "aria-checked", "true");
    cy.wrap(looks).should((all) => expect(all.at(-1)).to.equal("forest"));
    cy.get('[role="radio"][aria-label="Black and white"]').click();
    cy.wrap(looks).should((all) => expect(all.at(-1)).to.equal("black_and_white"));
    // A custom pair gets the nearest one there is.
    cy.get('[data-cy="colour-custom"]').click();
    cy.get('[data-cy="colour-code"]').clear().type("FFD400");
    cy.get('[data-cy="custom-part-below"]').click();
    cy.get('[data-cy="colour-code"]').clear().type("15110A");
    cy.wrap(looks).should((all) => expect(all.at(-1)).to.equal("amber"));
    cy.go("back");
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[data-cy="icon-follows"]').click();
    cy.wrap(looks).should((all) => expect(all.at(-1)).to.equal(""));
  });

  it("starts in the device's light or dark, follows it, and stops once Light or Dark is picked", () => {
    createAndLoginUser(testUser);
    const worn = (pair: string) => cy.get("html", { timeout: 20000 }).should("have.attr", "data-pair", pair);
    deviceTheme("dark");
    cy.visit("/settings");
    worn("Midnight").and("have.class", "dark");
    // While the app is open, too.
    deviceTheme("light");
    worn("Indigo").and("not.have.class", "dark");
    cy.get('[data-cy="settings-colour"]').click();
    cy.get('[data-cy="theme-system"]').should("have.attr", "aria-checked", "true");
    cy.get('[role="radio"][aria-label="Forest"]').click();
    worn("Forest");
    deviceTheme("dark");
    worn("Mint").and("have.class", "dark");
    cy.get('[data-cy="theme-light"]').click();
    worn("Forest").and("not.have.class", "dark");
    // The pop-up is still open afterwards.
    cy.reload();
    worn("Forest").and("not.have.class", "dark");
    cy.get('[data-cy="theme-system"]').click();
    worn("Mint").and("have.class", "dark");
  });

  it("switches areas off everywhere, but keeps at least four", () => {
    createAndLoginUser(testUser);
    cy.visit("/settings");
    cy.get('[data-cy="settings-nav-order"]', { timeout: 20000 }).should("contain", "Menu").click();
    // All on at first; the assistant is no part of it.
    cy.get('[data-cy^="area-on-"]').should("have.length", 7).each(($s) => cy.wrap($s).should("have.attr", "aria-checked", "true"));
    cy.get('[data-cy="area-on-assistant"]').should("not.exist");
    ["finance", "health", "learning", "events"].forEach((area) => {
      cy.get(`[data-cy="area-on-${area}"]`).click().should("have.attr", "aria-checked", "false");
    });
    // Home, Goals, Habits and Work are left.
    ["goals", "habits", "performance"].forEach((area) => cy.get(`[data-cy="area-on-${area}"]`).should("be.disabled"));
    cy.go("back");
    cy.contains("4 of 8 on").should("be.visible");

    cy.visit("/");
    cy.get('nav[aria-label="Main navigation"]', { timeout: 20000 }).within(() => {
      cy.contains("a", "Habits").should("be.visible");
      cy.contains("a", "Finance").should("not.exist");
    });
    cy.get('[data-cy="home-todo"]').should("be.visible");
    cy.contains("No habits yet").should("exist");
    cy.contains("h2", "Income and expenses").should("not.exist");

    cy.visit("/settings?pop=order");
    cy.get('[data-cy="settings-nav-order"]', { timeout: 20000 });
    cy.get("body").then(($b) => { if (!$b.find('[data-cy="area-on-finance"]').length) cy.get('[data-cy="settings-nav-order"]').click(); });
    cy.get('[data-cy="area-on-finance"]').click().should("have.attr", "aria-checked", "true");
    cy.get('[data-cy="area-on-goals"]').should("not.be.disabled");
  });
});
