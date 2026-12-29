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
    cy.get('[data-cy="premium-gate"]', { timeout: 15000 }).should("be.visible").and("contain", "Upgrade to Premium");
    cy.viewport(390, 844);
    cy.contains(".plate-notch", "Chat").should("be.visible"); // the page's own frame keeps the button clear of the header
    cy.get('[data-cy="premium-gate-upgrade"]').click();
    cy.contains("Unlock everything Zenso can do").should("be.visible");
    cy.get('[data-cy="assistant-input"]').should("not.exist");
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

  it("shows all three topics at once, without scrolling the row", () => {
    visitAssistant();
    cy.get('[data-cy="assistant-tab-finance"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="page-tabs"]').should(($list) => {
      const list = $list[0].getBoundingClientRect();
      for (const d of ["health", "finance", "performance"]) {
        const tab = Cypress.$(`[data-cy="assistant-tab-${d}"]`)[0].getBoundingClientRect();
        expect(tab.left, `${d} starts inside the row`).to.be.at.least(list.left - 1);
        expect(tab.right, `${d} ends inside the row`).to.be.at.most(list.right + 1);
      }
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

  it("switches topics like the tabs of the other screens on a phone", () => {
    cy.viewport(390, 844);
    visitAssistant("?domain=finance");
    // The notch names the open topic; the others stand in the row.
    cy.contains(".plate-notch", "Finance", { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="assistant-input"]').type("half a question");
    cy.get('[data-cy="page-tabs"] [data-cy="assistant-tab-health"]').click();
    cy.contains(".plate-notch", "Health").should("be.visible");
    cy.location("search").should("contain", "domain=health");
    cy.get('[data-cy="assistant-input"]').should("have.value", "half a question");

    // A swipe on the page goes to the next topic, a swipe in the history sheet does not.
    const swipe = (selector: string) => {
      const at = (x: number) => [{ identifier: 0, clientX: x, clientY: 300 }];
      cy.get(selector).trigger("touchstart", { touches: at(320), changedTouches: at(320), force: true });
      cy.get(selector).trigger("touchend", { touches: [], changedTouches: at(80), force: true });
    };
    visitAssistant("?domain=health");
    cy.contains(".plate-notch", "Health", { timeout: 15000 }).should("be.visible");
    cy.get('[data-cy="assistant-history"]').click();
    cy.get('[data-cy="history-sheet"]').should("be.visible");
    swipe('[data-cy="history-sheet"]');
    cy.location("search").should("contain", "domain=health");
    cy.get("body").type("{esc}");
    cy.get('[data-cy="history-sheet"]').should("not.exist");
    swipe('[data-cy="assistant-body"]');
    cy.location("search").should("not.contain", "domain=health");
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
