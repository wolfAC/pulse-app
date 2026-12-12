// Pure-function tests for how a question is routed before any model is involved.
import type { AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { buildDomainContext } from "../../src/features/ai/utils/ai-context";
import { buildFactsFallback, buildRetryNote, planAnswer } from "../../src/features/ai/utils/answer-planner";
import { buildMessages } from "../../src/features/ai/utils/prompts";
import { financeAnalytics, financeAnalyticsEmptyCurrentMonth } from "../support/assistant";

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

  it("answers greetings and 'what can you do' in code, with or without data", () => {
    for (const analyticsValue of [null, undefined, {}, analytics]) {
      for (const question of ["hello", "Hi!", "hey there", "Good morning", "what can you do?", "help", "thanks", "thank you!"]) {
        const plan = planAnswer({ domain: "finance", question, analytics: analyticsValue });
        expect(plan.kind, `${question} with ${JSON.stringify(analyticsValue)?.slice(0, 20)}`).to.equal("help");
        if (plan.kind === "help") expect(plan.text).to.not.contain("transactions");
      }
    }
    const health = planAnswer({ domain: "health", question: "hello", analytics: null });
    expect(health.kind).to.equal("help");
    if (health.kind === "help") expect(health.text).to.contain("your health");
  });

  it("does not treat a real question that starts with a greeting as small talk", () => {
    for (const question of ["hello, why is my spending up?", "hi what did I spend on food", "help me understand my budget"]) {
      expect(planAnswer({ domain: "finance", question, analytics }).kind, question).to.not.equal("help");
    }
  });

  describe("months other than this one", () => {
    const empty: AnalyticsInput = { finance: financeAnalyticsEmptyCurrentMonth as AnalyticsInput["finance"] };
    const ask = (question: string, input: AnalyticsInput = analytics) =>
      planAnswer({ domain: "finance", question, analytics: input, currency: "INR" });

    it("has data when this month is empty but earlier months are not", () => {
      const facts = buildDomainContext("finance", empty);
      expect(facts.hasData).to.equal(true);
      expect(facts.text).to.contain("Current month (December 2026): no transactions yet");
      expect(facts.text).to.contain("Last month (November 2026): income 85000, expenses 66000");
      expect(facts.text).to.contain("September 2026: income 82000, expenses 58000");
      // An empty month is not shown as "you spent nothing" figures, and months with nothing are skipped.
      expect(facts.text).to.not.contain("Savings rate: 0%").and.to.not.contain("October 2026");
      expect(planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics: empty }).kind).to.equal("model");
    });

    it("is still empty when no month has any transactions", () => {
      const nothing = {
        finance: {
          ...financeAnalyticsEmptyCurrentMonth,
          monthly: financeAnalyticsEmptyCurrentMonth.monthly.map((m) => ({ ...m, income: 0, expense: 0 })),
        } as AnalyticsInput["finance"],
      };
      expect(ask("How much did I spend last month?", nothing).kind).to.equal("no_data");
    });

    it("answers last month from last month, never from this month", () => {
      for (const question of [
        "How much did I spend last month?",
        "how much i spent in previous month",
        "How much did I spend in the prior month?",
      ]) {
        const plan = ask(question);
        expect(plan.kind, question).to.equal("shortcut");
        if (plan.kind === "shortcut") {
          expect(plan.text, question).to.contain("66,000").and.to.contain("November 2026");
          expect(plan.text, question).to.not.contain("62,000");
        }
      }
      const income = ask("What was my income last month?");
      if (income.kind === "shortcut") expect(income.text).to.contain("85,000");
      const top = ask("What was my top spending category last month?");
      if (top.kind === "shortcut") expect(top.text).to.contain("Food").and.to.contain("19,000");
      const rate = ask("What was my savings rate last month?");
      if (rate.kind === "shortcut") expect(rate.text).to.contain("22%");
    });

    it("answers last month when this month is still empty", () => {
      const plan = ask("how much I spent in previous month", empty);
      expect(plan.kind).to.equal("shortcut");
      if (plan.kind === "shortcut") expect(plan.text).to.contain("66,000");
      const thisMonth = ask("How much did I spend this month?", empty);
      expect(thisMonth.kind).to.equal("shortcut");
      if (thisMonth.kind === "shortcut") {
        expect(thisMonth.text).to.contain("no transactions this month yet").and.to.contain("66,000");
      }
    });

    it("answers a named month, and says so when it has no data or is out of range", () => {
      const sept = ask("How much did I spend in September?");
      if (sept.kind === "shortcut") expect(sept.text).to.contain("58,000").and.to.contain("September 2026");
      else expect.fail("September should be a shortcut");
      const oct = ask("How much did I spend in October?");
      if (oct.kind === "shortcut") expect(oct.text).to.contain("don't have any transactions for October 2026");
      else expect.fail("October should be a shortcut");
      const march = ask("How much did I spend in March?");
      if (march.kind === "shortcut") expect(march.text).to.contain("last six months");
      else expect.fail("March should be a shortcut");
    });

    it("sends spans the totals cannot answer to the model instead of guessing", () => {
      for (const question of [
        "How much did I spend last week?",
        "How much did I spend today?",
        "How much did I spend this year?",
        "How much did I spend in total?",
        "How much did I spend in the last 3 months?",
      ]) {
        expect(ask(question).kind, question).to.equal("model");
      }
    });

    it("works with an older cache that has no monthly history", () => {
      const old: AnalyticsInput = {
        finance: { ...financeAnalytics, monthly: undefined } as AnalyticsInput["finance"],
      };
      const plan = ask("How much did I spend this month?", old);
      expect(plan.kind).to.equal("shortcut");
      if (plan.kind === "shortcut") expect(plan.text).to.contain("62,000");
      expect(ask("How much did I spend last month?", old).kind).to.equal("model");
    });
  });

  describe("currency", () => {
    it("tells the model which currency the money is in", () => {
      const inr = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics, currency: "INR" });
      expect(inr.kind).to.equal("model");
      if (inr.kind === "model") expect(inr.facts.text).to.match(/^Currency: INR \(₹\)\./);
      const usd = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics, currency: "USD" });
      if (usd.kind === "model") expect(usd.facts.text).to.contain("Currency: USD ($)");
      const eur = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics, currency: "EUR" });
      if (eur.kind === "model") expect(eur.facts.text).to.contain("EUR (€)");
    });

    it("adds nothing without a currency or for topics with no money", () => {
      const none = planAnswer({ domain: "finance", question: "Why is my spending changing?", analytics });
      if (none.kind === "model") expect(none.facts.text).to.not.contain("Currency:");
      const health: AnalyticsInput = {
        health: { averages: { sleep: 6.4, steps: 5000, calories: 2000, water: 6 }, workouts: { countLast7Days: 2, totalCaloriesBurned: 500, mostFrequentType: "Run" }, trends: { sleepDelta: 0, stepsDelta: 0 }, insights: [] },
      };
      const plan = planAnswer({ domain: "health", question: "Why is my sleep changing?", analytics: health, currency: "INR" });
      if (plan.kind === "model") expect(plan.facts.text).to.not.contain("Currency:");
    });

    it("tells the model to write amounts with the currency", () => {
      const messages = buildMessages("finance", "Why is my spending up?", "Currency: INR (₹).\nExpenses: 62000");
      expect(messages[0].content).to.contain("currency named in FACTS").and.to.contain("Currency: INR");
    });
  });
});
