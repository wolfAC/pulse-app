import { clearIDB, createAndLoginUser } from "../support/constants";
import { assistantReplies, patchPrefs, visitAssistant } from "../support/assistant";

describe("Assistant page: access, navigation and deep links", () => {
  const testUser = { email: "assistant-page@example.com", name: "Page Tester", pin: "123456" };

  beforeEach(() => {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("locks the page behind the premium gate for free users", () => {
    visitAssistant("", { premium: false });
    cy.get('[aria-label="Upgrade to unlock Advanced Analytics"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-input"]').should("exist"); // visible but dimmed and not interactive
    cy.get('[data-cy="assistant-input"]').parents().should(($els) => {
      const blocked = $els.toArray().some((el) => getComputedStyle(el).pointerEvents === "none");
      expect(blocked, "an ancestor blocks pointer events").to.equal(true);
    });
  });

  it("shows an Assistant entry in the sidebar", () => {
    cy.visit("/");
    cy.get('a[href="/assistant"]', { timeout: 15000 }).should("exist");
  });

  it("still shows the Assistant entry for people with a saved custom nav order", () => {
    patchPrefs({ navItemOrder: ["/", "/goals", "/finance"] });
    cy.visit("/");
    cy.get('a[href="/finance"]', { timeout: 15000 }).should("exist");
    cy.get('a[href="/assistant"]').should("exist");
  });

  it("stretches the topic tabs across the full width, with the three tabs sharing it evenly", () => {
    visitAssistant();
    cy.get('[data-cy="assistant-tab-finance"]', { timeout: 15000 }).should("exist");
    cy.get('[aria-label="Topic"]').then(($list) => {
      const list = $list[0].getBoundingClientRect();
      const page = Cypress.$('[data-cy="assistant-page"]')[0];
      const style = getComputedStyle(page);
      const content = page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      expect(Math.abs(list.width - content), "tab strip fills the page content width").to.be.lessThan(2);
      const widths = ["health", "finance", "performance"].map((d) => Cypress.$(`[data-cy="assistant-tab-${d}"]`)[0].getBoundingClientRect().width);
      expect(Math.max(...widths) - Math.min(...widths), "tabs are about equal").to.be.lessThan(2);
    });
  });

  it("switches between the three topics through the URL", () => {
    visitAssistant();
    cy.get('[data-cy="assistant-tab-health"]', { timeout: 15000 }).click();
    cy.location("search").should("contain", "domain=health");
    cy.get('[data-cy="assistant-input"]').should("exist");
    cy.contains('[data-cy="assistant-suggestion"]', "What is my average sleep?").should("exist");
    cy.get('[data-cy="assistant-tab-performance"]').click();
    cy.location("search").should("contain", "domain=performance");
    cy.contains('[data-cy="assistant-suggestion"]', "What were my blockers?").should("exist");
    cy.get('[data-cy="assistant-tab-finance"]').click();
    cy.location("search").should("contain", "domain=finance");
    cy.get('[data-cy="assistant-input"]').should("exist");
  });

  it("opens a topic from a link and asks its question once", () => {
    // A refused question needs no data, so this does not depend on the analytics run.
    visitAssistant("?domain=finance&q=What%20is%20my%20tax%20liability%3F");
    cy.get('[data-cy="chat-message"][data-cy-role="user"]', { timeout: 15000 }).should(
      "contain.text",
      "What is my tax liability?",
    );
    assistantReplies().last().should("have.attr", "data-cy-source", "guardrail");
    // The question is dropped from the URL so a refresh does not ask it again.
    cy.location("search").should("not.contain", "q=");
    cy.location("search").should("contain", "domain=finance");
    cy.reload();
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="chat-message"]').should("have.length", 0);
  });

  it("keeps the message box and footer above the bottom bar on a phone", () => {
    cy.viewport(390, 844);
    visitAssistant();
    cy.get('[data-cy="bottom-nav"]', { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="assistant-send"]').should("be.visible");
    cy.get('[data-cy="bottom-nav"]').then(($nav) => {
      const navTop = $nav[0].getBoundingClientRect().top;
      for (const sel of ['[data-cy="assistant-input"]', '[data-cy="assistant-send"]', '[data-cy="assistant-disclaimer"]']) {
        cy.get(sel).then(($el) => {
          expect($el[0].getBoundingClientRect().bottom, `${sel} bottom vs bottom bar top`).to.be.at.most(navTop);
        });
      }
    });
  });

  it("hides the bottom bar and keeps the input on screen while the keyboard is open", () => {
    cy.viewport(390, 844);
    visitAssistant();
    cy.get('[data-cy="assistant-input"]', { timeout: 15000 }).click();
    cy.get('[data-cy="bottom-nav"]').should("be.visible");
    cy.get("html").should("not.have.attr", "data-keyboard");

    // A phone keyboard shrinks the visible height; simulate it by shrinking the viewport.
    cy.viewport(390, 480);
    cy.get("html").should("have.attr", "data-keyboard", "open");
    cy.get('[data-cy="bottom-nav"]').should("not.be.visible");
    cy.get('[data-cy="assistant-input"]').then(($el) => {
      expect($el[0].getBoundingClientRect().bottom, "input stays inside the shrunken screen").to.be.at.most(480);
    });
    cy.get('[data-cy="assistant-disclaimer"]').then(($el) => {
      expect($el[0].getBoundingClientRect().bottom).to.be.at.most(480);
    });

    // Closing the keyboard brings everything back.
    cy.get('[data-cy="assistant-input"]').blur();
    cy.viewport(390, 844);
    cy.get("html").should("not.have.attr", "data-keyboard");
    cy.get('[data-cy="bottom-nav"]').should("be.visible");
  });
});
