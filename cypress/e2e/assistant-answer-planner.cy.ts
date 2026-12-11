// Pure-function tests for how a question is routed before any model is involved.
import type { AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { buildDomainContext } from "../../src/features/ai/utils/ai-context";
import { buildFactsFallback, buildRetryNote, planAnswer } from "../../src/features/ai/utils/answer-planner";
import { financeAnalytics } from "../support/assistant";

const analytics: AnalyticsInput = { finance: financeAnalytics as AnalyticsInput["finance"] };

describe("answer planner", () => {
  it("refuses advice before looking at data", () => {
    const plan = planAnswer({ domain: "finance", question: "Should I invest in mutual funds?", analytics });
    expect(plan.kind).to.equal("guardrail");
    if (plan.kind === "guardrail") {
      expect(plan.intent).to.equal("financial_advice");
      expect(plan.text).to.contain("can't give tax, investment or loan advice");
    }
  });

  it("answers common questions from the data, formatted for the currency", () => {
    const plan = planAnswer({ domain: "finance", question: "How much did I spend this month?", analytics, currency: "INR" });
    expect(plan.kind).to.equal("shortcut");
    if (plan.kind === "shortcut") expect(plan.text).to.contain("62,000");
  });

  it("reports missing data instead of calling the model", () => {
    for (const analyticsValue of [null, undefined, {}]) {
      const plan = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics: analyticsValue });
      expect(plan.kind).to.equal("no_data");
    }
    expect(planAnswer({ domain: "health", question: "How was my sleep?", analytics }).kind).to.equal("no_data");
  });

  it("treats all-zero analytics (a new user) as no data, even for common questions", () => {
    const zeros = {
      finance: {
        currentMonth: { totalIncome: 0, totalExpense: 0, savingsRate: 0, topSpendingCategory: "None", topSpendingAmount: 0, budgetUtilization: 0, overspentCategories: [], recurringSubscriptions: [], hiddenFees: [] },
        trend: { savingsRateDelta: 0, spendingDelta: 0, incomeDelta: 0 },
        insights: [],
      },
    } as AnalyticsInput;
    expect(planAnswer({ domain: "finance", question: "How much did I spend this month?", analytics: zeros }).kind).to.equal("no_data");
    expect(planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics: zeros }).kind).to.equal("no_data");
  });

  it("sends open questions to the model with the facts", () => {
    const plan = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics });
    expect(plan.kind).to.equal("model");
    if (plan.kind === "model") {
      expect(plan.facts.hasData).to.equal(true);
      expect(plan.facts.text).to.contain("Expenses: 62000");
    }
  });

  it("prefers a guardrail over a shortcut when both could match", () => {
    const plan = planAnswer({
      domain: "finance",
      question: "How much did I spend, and what is my tax liability?",
      analytics,
    });
    expect(plan.kind).to.equal("guardrail");
  });

  it("builds a fallback from the facts and a retry note from the bad numbers", () => {
    const facts = buildDomainContext("finance", analytics);
    const fallback = buildFactsFallback("finance", facts);
    expect(fallback).to.contain("your finance").and.to.contain("Expenses: 62000");
    const note = buildRetryNote([99999, 1, 2, 3, 4, 5, 6]);
    expect(note).to.contain("99999").and.to.contain("do not calculate");
    expect(note).to.not.contain("6)");
  });
});
