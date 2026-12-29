import { typedDb } from "../../src/db/dexie";
import { isNarrativeFresh } from "../../src/features/ai/hooks/use-narrative-generator";
import { answerShortcut } from "../../src/features/ai/utils/shortcuts";
import {
  assistantReplies,
  clearAnalytics,
  E2E_PREMIUM_KEY,
  financeAnalytics,
  seedFinanceAnalytics,
  visitAssistant,
  waitForAnalytics,
} from "../support/assistant";
import { clearIDB, createAndLoginUser, putRecord } from "../support/constants";

describe("Assistant: dashboard connection (pure)", () => {
  it("does not answer a 'why' question with a single number", () => {
    const analytics = { finance: financeAnalytics } as never;
    expect(answerShortcut("finance", "Why is my savings rate changing?", analytics)).to.equal(null);
    expect(answerShortcut("finance", "What is my savings rate?", analytics)).to.contain("27%");
  });

  it("treats a summary as fresh for the rest of the day it was written", () => {
    const morning = new Date(2026, 5, 15, 8).getTime();
    expect(isNarrativeFresh({ content: "x", createdAt: morning }, new Date(2026, 5, 15, 23))).to.equal(true);
    expect(isNarrativeFresh({ content: "x", createdAt: morning }, new Date(2026, 5, 16, 0, 1))).to.equal(false);
    expect(isNarrativeFresh(undefined)).to.equal(false);
  });
});

describe("Assistant: dashboard connection (in the app)", () => {
  const testUser = { email: "assistant-dash@example.com", name: "Dash Tester", pin: "123456" };

  const narrativeRows = () =>
    cy.wrap(null).then(() => typedDb.aiInsightsCache.where("userEmail").equals(testUser.email).filter((i) => i.insightType === "ai_narrative").toArray());

  /** Polls until the narrative row for a module exists (the generator runs after the model is ready). */
  function waitForNarrative(module: string, attemptsLeft = 30): void {
    cy.wrap(null)
      .then(() => typedDb.aiInsightsCache.get(`ai_narrative_${module}_${testUser.email}`))
      .then((row) => {
        if (row) return;
        if (attemptsLeft <= 0) throw new Error(`No ${module} summary was written`);
        cy.wait(500);
        waitForNarrative(module, attemptsLeft - 1);
      });
  }

  /** Home offers Ask AI on a card once the card has something to show. */
  function seedCards() {
    const now = Date.now();
    putRecord("PulseFinanceDB", "transactions", {
      id: "ask-payment", userEmail: testUser.email, type: "expense", amount: 450, category: "Food & Dining", counterParty: "Lunch",
      source: "manual", context: "personal", transactionDate: new Date(now).toISOString(), createdAt: now, updatedAt: now, syncStatus: "pending",
    });
    putRecord("PulseFinanceDB", "healthEntries", {
      id: "ask-health", userEmail: testUser.email, type: "steps", healthKey: "ask-health", value: 8000, unit: "steps",
      createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
    });
  }

  function visitDashboard(premium = true) {
    cy.visit("/", {
      onBeforeLoad(win) {
        if (premium) win.localStorage.setItem(E2E_PREMIUM_KEY, "1");
      },
    });
  }

  /** Opens the assistant, asks an open question so the model is set up, then returns once it answered. */
  function warmUpModel(replies: string[]) {
    clearAnalytics(testUser.email);
    visitAssistant("", { engine: { replies, tokenDelayMs: 20 } });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
    cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
  }

  beforeEach(() => {
    // Firestore is deliberately not blocked here: with it blocked the dashboard's FeatureGate
    // never leaves its loading skeleton (it waits for the pricing fetch).
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("keeps the rule-based insights when there is no AI summary", () => {
    clearAnalytics(testUser.email);
    visitDashboard();
    cy.get('[data-cy="insights-section"]', { timeout: 20000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.get('[data-cy="insights-card-finance"] [data-cy="insight-item"]', { timeout: 10000 }).should("contain.text", "Spending is 96% of budget");
    cy.get('[data-cy="insight-narrative"]').should("not.exist");
  });

  it("shows an AI summary written by the assistant, next to the rule-based insights", () => {
    warmUpModel(["Spending is shifting.", "You spent 62000 this month, mostly on Food."]);
    waitForNarrative("finance");
    visitDashboard();
    cy.get('[data-cy="insights-card-finance"] [data-cy="insight-narrative"]', { timeout: 20000 })
      .should("contain.text", "You spent 62000 this month")
      .and("contain.text", "Written on this device");
    // The dashboard never loads a model itself.
    cy.window().its("__loadedModel").should("be.undefined");
    narrativeRows().should("have.length", 1);
  });

  it("throws away a summary whose numbers are not in the data, and does not retry in a loop", () => {
    warmUpModel(["Spending is shifting.", "You spent 99999 this month."]);
    cy.wait(4000);
    narrativeRows().should("have.length", 0);
    // Counting what the model was asked: the question, the finance summary, and (when there are more
    // than three insights) the pick. Whatever the count, it must stop growing: no retry loop.
    cy.window().then((win) => {
      const calls = (win as unknown as { __chatCalls?: number }).__chatCalls ?? 0;
      expect(calls).to.be.within(2, 3);
      cy.wait(4000);
      cy.window().its("__chatCalls").should("equal", calls);
    });
  });

  it("links the dashboard to the assistant for premium users, and not for free users", () => {
    seedCards();
    visitDashboard();
    cy.get('[data-cy="insights-card-finance"]', { timeout: 20000 }).should("exist");
    cy.get('[data-cy="ask-ai"][data-cy-domain="finance"]').first().should("have.attr", "href").and("contain", "/assistant?domain=finance&q=");
    cy.get('[data-cy="finance-score-card"] [data-cy="ask-ai"]').click();
    cy.location("pathname").should("equal", "/assistant");
    cy.location("search").should("contain", "domain=finance");
    cy.get('[data-cy="chat-message"][data-cy-role="user"]', { timeout: 15000 }).should("contain.text", "Why is my savings rate changing?");

    cy.visit("/", { onBeforeLoad: (win) => win.localStorage.removeItem(E2E_PREMIUM_KEY) });
    cy.get('[data-cy="finance-score-card"]', { timeout: 20000 }).should("exist");
    cy.get('[data-cy="ask-ai"]').should("not.exist");
  });

  it("puts an Ask AI link on the savings, performance, health and spending cards", () => {
    seedCards();
    // The Productivity card offers it once there is a score.
    const createdAt = Date.now();
    putRecord("PulseFinanceDB", "reviews", {
      id: "ask-review", userEmail: testUser.email, reviewKey: "ask-review", context: "work", period: "daily", overallScore: 70,
      metrics: { productivity: 70, quality: 70, communication: 70, learning: 70 }, highlights: [], blockers: [], improvements: [],
      notes: "", createdAt, updatedAt: createdAt, deleted: false, sourceDevice: "web", syncVersion: 1,
    });
    visitDashboard();
    cy.get('[data-cy="finance-score-card"] [data-cy="ask-ai"]', { timeout: 20000 }).should("have.attr", "href").and("contain", "savings");
    cy.get('[data-cy="productivity-score-card"] [data-cy="ask-ai"]').should("have.attr", "href").and("contain", "domain=performance");
    cy.get('[data-cy="health-summary-card"] [data-cy="ask-ai"]').should("have.attr", "href").and("contain", "domain=health");
    cy.get('[data-cy="spending-trend-chart"] [data-cy="ask-ai"]').should("have.attr", "href").and("contain", "spending");
  });
});
