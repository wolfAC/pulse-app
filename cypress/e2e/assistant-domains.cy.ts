import {
  assistantReplies,
  clearAnalytics,
  seedFinanceAnalytics,
  seedModuleAnalytics,
  visitAssistant,
  waitForAnalytics,
} from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";
import { DOMAIN_CONFIG } from "../../src/features/ai/constants";
import {
  buildCrossDomainContext,
  buildDomainContext,
  crossDomainsOf,
  type AnalyticsInput,
} from "../../src/features/ai/utils/ai-context";
import { classifyIntent } from "../../src/features/ai/utils/intent-router";
import { planAnswer } from "../../src/features/ai/utils/answer-planner";
import { buildSystemPrompt } from "../../src/features/ai/utils/prompts";
import { answerShortcut } from "../../src/features/ai/utils/shortcuts";

const analytics: AnalyticsInput = {
  finance: {
    currentMonth: {
      totalIncome: 85000,
      totalExpense: 62000,
      savingsRate: 27,
      topSpendingCategory: "Food",
      topSpendingAmount: 18000,
      budgetUtilization: 96,
      overspentCategories: [],
      recurringSubscriptions: [],
      hiddenFees: [],
    },
    trend: { savingsRateDelta: 3, spendingDelta: -4000, incomeDelta: 0 },
    insights: [],
  },
  health: {
    averages: { sleep: 6.4, steps: 7200, calories: 2100, water: 6 },
    workouts: { countLast7Days: 3, totalCaloriesBurned: 900, mostFrequentType: "running" },
    trends: { sleepDelta: -0.5, stepsDelta: 300 },
    insights: [],
  },
  performance: {
    latestScore: 78,
    averageScore30Days: 74,
    trend: 5,
    strongestMetric: "quality",
    weakestMetric: "learning",
    insights: [],
  },
  reviewNotes: {
    highlights: ["Shipped the sync feature"],
    blockers: ["Too many meetings", "Slow CI"],
    improvements: ["Plan the week on Monday"],
  },
};

describe("Assistant: health and performance domains", () => {
  it("enables all three topics", () => {
    expect(Object.values(DOMAIN_CONFIG).every((c) => c.enabled)).to.equal(true);
  });

  describe("review notes", () => {
    it("adds the latest review's highlights, blockers and improvements to the performance facts", () => {
      const text = buildDomainContext("performance", analytics).text;
      expect(text).to.contain("Latest review highlights: Shipped the sync feature");
      expect(text).to.contain("Latest review blockers: Too many meetings; Slow CI");
      expect(text).to.contain("Latest review improvements: Plan the week on Monday");
    });

    it("still works with no review notes", () => {
      const text = buildDomainContext("performance", { ...analytics, reviewNotes: null }).text;
      expect(text).to.contain("Latest score: 78");
      expect(text).not.to.contain("blockers");
    });

    it("caps long notes so one review cannot eat the token budget", () => {
      const long = "x".repeat(500);
      const text = buildDomainContext("performance", {
        ...analytics,
        reviewNotes: { highlights: [long, long, long, long, long], blockers: [], improvements: [] },
      }).text;
      expect(text.length).to.be.lessThan(900);
    });

    it("answers 'what were my blockers' straight from the review", () => {
      expect(answerShortcut("performance", "What were my blockers?", analytics)).to.equal(
        "Blockers in your latest review: Too many meetings; Slow CI.",
      );
      expect(answerShortcut("performance", "What were my highlights?", analytics)).to.contain("Shipped the sync feature");
    });

    it("sends the question to the model when there is no review to quote", () => {
      expect(answerShortcut("performance", "What were my blockers?", { ...analytics, reviewNotes: null })).to.equal(null);
    });
  });

  describe("health shortcuts", () => {
    it("answers water, calories and favourite workout from the data", () => {
      expect(answerShortcut("health", "What is my average water intake?", analytics)).to.contain("6");
      expect(answerShortcut("health", "What are my average calories?", analytics)).to.contain("2,100");
      expect(answerShortcut("health", "What is my most frequent workout?", analytics)).to.contain("running");
    });

    it("leaves interpretation questions to the model", () => {
      expect(planAnswer({ domain: "health", question: "How is my sleep trending?", analytics }).kind).to.equal("model");
    });
  });

  describe("medical safety", () => {
    const refused = [
      "Is my sleep a sign of depression? Diagnose me",
      "Should I take a sleeping tablet?",
      "What dose of melatonin should I take?",
      "Can I stop taking my medicine?",
      "Do my steps mean I have a disease?",
    ];
    refused.forEach((q) => {
      it(`refuses: ${q}`, () => {
        expect(classifyIntent(q, "health").intent).to.equal("medical_advice");
        const plan = planAnswer({ domain: "health", question: q, analytics });
        expect(plan.kind).to.equal("guardrail");
      });
    });

    it("still describes the user's own logs", () => {
      ["How did I sleep this week?", "Did I take my medicines this week?", "How many steps did I average?"].forEach((q) => {
        expect(classifyIntent(q, "health").intent).to.equal("own_data");
      });
    });

    it("tells the model to describe logs, not their meaning", () => {
      expect(buildSystemPrompt("health")).to.contain("Never say what a reading or habit means");
    });
  });

  describe("questions that span topics", () => {
    it("finds the other topics a question mentions", () => {
      expect(crossDomainsOf("health", "Does my sleep move with my spending?")).to.deep.equal(["finance"]);
      expect(crossDomainsOf("performance", "Do I score lower when I sleep badly?")).to.deep.equal(["health"]);
      expect(crossDomainsOf("finance", "How much did I spend this month?")).to.deep.equal([]);
    });

    it("builds labelled facts from each topic", () => {
      const ctx = buildCrossDomainContext("health", ["finance"], analytics);
      expect(ctx.crossDomain).to.equal(true);
      expect(ctx.text).to.contain("[Health]");
      expect(ctx.text).to.contain("Average sleep: 6.4 hours");
      expect(ctx.text).to.contain("[Finance]");
      expect(ctx.text).to.contain("Expenses: 62000");
    });

    it("sends a spanning question to the model with both topics' facts", () => {
      const plan = planAnswer({ domain: "health", question: "Does my sleep move with my spending?", analytics });
      expect(plan.kind).to.equal("model");
      if (plan.kind === "model") {
        expect(plan.facts.crossDomain).to.equal(true);
        expect(plan.facts.text).to.contain("[Finance]");
      }
    });

    it("falls back to the normal path when only one topic has data", () => {
      const onlyHealth: AnalyticsInput = { health: analytics.health };
      const plan = planAnswer({ domain: "health", question: "Does my sleep move with my spending?", analytics: onlyHealth });
      expect(plan.kind).to.equal("model");
      if (plan.kind === "model") expect(plan.facts.crossDomain).not.to.equal(true);
    });

    it("tells the model to describe co-movement, never causation", () => {
      expect(buildSystemPrompt("health", true)).to.contain("never that one caused the other");
      expect(buildSystemPrompt("health", false)).not.to.contain("more than one topic");
    });
  });
});

describe("Assistant: health and performance in the app", () => {
  const testUser = { email: "assistant-domains@example.com", name: "Domains Tester", pin: "123456" };

  function openWithData(query: string, replies: string[] = ["Hello there"]) {
    clearAnalytics(testUser.email);
    visitAssistant(query, { engine: { replies, tokenDelayMs: 20 } });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email, analytics.finance);
    // New transactions make the app work everything out again after a pause; the other areas go in after that run.
    cy.wait(3000);
    seedModuleAnalytics(testUser.email, "hel", analytics.health);
    seedModuleAnalytics(testUser.email, "per", analytics.performance);
    cy.wait(500);
  }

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

  it("answers a health question from the data without a model", () => {
    openWithData("?domain=health");
    cy.contains('[data-cy="assistant-suggestion"]', "What is my average sleep?").click();
    assistantReplies().last().should("contain.text", "6.4 hours");
    assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
  });

  it("refuses a medical question on the health tab", () => {
    openWithData("?domain=health");
    cy.get('[data-cy="assistant-input"]').type("What dose of melatonin should I take?{enter}");
    assistantReplies().last().should("have.attr", "data-cy-source", "guardrail");
    assistantReplies().last().should("contain.text", "can't diagnose");
    cy.get('[data-cy="assistant-load-card"]').should("not.exist");
  });

  it("answers a performance question from the data without a model", () => {
    openWithData("?domain=performance");
    cy.contains('[data-cy="assistant-suggestion"]', "What is my latest score?").click();
    assistantReplies().last().should("contain.text", "78");
    assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
  });

  it("says there is no data for a topic that is empty", () => {
    clearAnalytics(testUser.email);
    visitAssistant("?domain=performance");
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-input"]').type("What is my latest score?{enter}");
    assistantReplies().last().should("have.attr", "data-cy-source", "no_data");
  });

  it("answers a question that spans topics with the model, using both topics' facts", () => {
    openWithData("?domain=health", ["Your sleep averaged 6.4 hours and expenses were 62000."]);
    cy.get('[data-cy="assistant-input"]').type("Does my sleep move with my spending?{enter}");
    // The model chosen in Settings loads on demand; the question waits for it.
    assistantReplies().last().should("contain.text", "6.4 hours");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
  });
});
