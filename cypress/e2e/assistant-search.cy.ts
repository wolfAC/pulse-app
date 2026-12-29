// The app searches the stored records first. It answers alone when the figures say it all; otherwise the model gets only those.
import type { CalcRow } from "../../src/features/ai/calc/spec";
import { type SearchRecords, searchRecords } from "../../src/features/ai/search";
import type { HealthRow } from "../../src/features/ai/search/health";
import type { ReviewRow } from "../../src/features/ai/search/performance";
import { planAnswer } from "../../src/features/ai/utils/answer-planner";
import type { AIDomain } from "../../src/features/ai/types";

const pay = (date: string, amount: number, merchant: string, category: string, type: CalcRow["type"] = "expense"): CalcRow => ({ date, amount, merchant, category, type });
const log = (date: string, kind: string, value: number, unit = ""): HealthRow => ({ date, kind, value, unit });
const workout = (date: string, type: string, minutes: number, calories: number): HealthRow => ({ date, kind: "workout", value: minutes, unit: "minutes", workout: { type, name: `Morning ${type}`, calories } });
const review = (date: string, score: number, productivity: number, blockers: string[] = [], highlights: string[] = []): ReviewRow => ({ date, score, metrics: { productivity }, blockers, highlights, improvements: [] });

const records: SearchRecords = {
  finance: [
    pay("2026-10-03", 600, "Swiggy", "Food & Dining"),
    pay("2026-10-12", 400, "Zomato", "Food & Dining"),
    pay("2026-10-20", 5000, "Landlord", "Rent"),
    pay("2026-11-02", 1500, "Swiggy", "Food & Dining"),
    pay("2026-11-15", 500, "Zomato", "Food & Dining"),
    pay("2026-11-20", 5000, "Landlord", "Rent"),
    pay("2026-11-22", 300, "City Clinic", "Health"),
    pay("2026-11-01", 40000, "Employer", "Salary", "income"),
    pay("2025-07-09", 750, "Uber", "Transport"),
  ],
  health: [
    log("2026-11-02", "sleep", 6, "hours"), log("2026-11-03", "sleep", 8, "hours"),
    log("2026-12-21", "sleep", 7, "hours"), log("2026-12-22", "sleep", 8, "hours"),
    log("2026-11-05", "steps", 4000), log("2026-11-06", "steps", 12000),
    log("2026-11-01", "weight", 72, "kg"), log("2026-11-28", "weight", 70, "kg"),
    workout("2026-11-04", "running", 30, 300), workout("2026-11-08", "yoga", 45, 150), workout("2026-10-08", "running", 20, 200),
  ],
  performance: [
    review("2026-10-10", 6, 5, ["Too many meetings"]),
    review("2026-11-10", 8, 7, ["Waiting for the design"], ["Shipped the deadline early"]),
    review("2026-11-24", 7, 9, ["Slow laptop"]),
  ],
};
const today = new Date(2026, 11, 29);
const find = (domain: AIDomain, question: string) => searchRecords(domain, question, records, { today });
const answer = (domain: AIDomain, question: string) => find(domain, question)?.answer ?? null;

describe("Assistant: searching the records first", () => {
  it("finance: totals for a category or a payee, in the period asked", () => {
    expect(answer("finance", "how much did I spend on food in november")).to.contain("You spent 2,000 on Food & Dining (November 2026, 2 payments)");
    expect(answer("finance", "how much did I spend on swiggy this year")).to.contain("2,100").and.to.contain("Swiggy");
    expect(answer("finance", "how much did I spend on health in november")).to.contain("300");
    expect(answer("finance", "how much did I spend in july 2025")).to.contain("750");
    expect(answer("finance", "how many times did I pay zomato this year")).to.contain("2 payments");
  });

  it("finance: the biggest payment, the latest one and a comparison", () => {
    expect(answer("finance", "what was my biggest payment in november")).to.contain("5,000 to Landlord on 20 Nov 2026");
    expect(answer("finance", "when did I last pay uber")).to.contain("9 Jul 2025");
    expect(answer("finance", "did I spend more on food in november than in october")).to.contain("2,000").and.to.contain("1,000 more (100%)").and.to.contain("Swiggy: 1,500, before 600");
    expect(answer("finance", "compare november and october spending")).to.contain("7,300").and.to.contain("6,000");
  });

  it("finance: 'why' gets the figures for the model instead of an answer", () => {
    const why = find("finance", "why did I spend more on food in november?");
    expect(why?.answer).to.equal(null);
    expect(why?.lines.join("\n")).to.contain("Spending on Food & Dining in November 2026: 2,000").and.to.contain("October 2026: 1,000").and.to.contain("Big payment: 1,500 to Swiggy");
    // Nothing this month: the latest month there is.
    expect(find("finance", "why is my spending changing?")?.lines[0]).to.contain("November 2026: 7,300");
  });

  it("finance: exact days, and never a total for something it doesn't know", () => {
    expect(answer("finance", "how much did I spend on 2 november")).to.contain("1,500");
    expect(answer("finance", "how much did I spend from 1st November to 15th November 2026")).to.contain("2,000");
    ["how much did I spend on spaceships in november", "how much did I spend on food in november excluding swiggy", "food payments over 500 in november"].forEach((q) => expect(answer("finance", q), q).to.equal(null));
    expect(find("finance", "how much did I spend on spaceships in november")?.lines[0]).to.contain("spaceships");
  });

  it("finance: leaves budgets, sums and unknown things alone", () => {
    ["which budgets am I over", "what is my savings rate", "how much do I owe"].forEach((q) => expect(find("finance", q), q).to.equal(null));
    ["average food spend per week last month", "how much would I save if I cut rent by 20%", "how much did I spend this month?"].forEach((q) => expect(answer("finance", q), q).to.equal(null));
  });

  it("health: averages, bests, changes and workouts", () => {
    expect(answer("health", "how much did I sleep last week")).to.contain("7.5 hours a day on average").and.to.contain("2 logged days");
    expect(answer("health", "which day had the most steps in november")).to.contain("12,000 on 6 Nov 2026");
    expect(answer("health", "how did my weight change in november")).to.contain("70 kg on 28 Nov 2026");
    expect(answer("health", "how many workouts did I do in november")).to.contain("2 workouts, 75 minutes, 450 kcal burned");
    expect(answer("health", "when was my last run")).to.contain("4 Nov 2026");
    expect(find("health", "do I sleep better after a workout in november")?.answer).to.equal(null);
    expect(find("health", "am I healthy")).to.equal(null);
  });

  it("performance: scores, metrics, blockers and what was written", () => {
    expect(answer("performance", "what was my score in november")).to.contain("7.5 on average, from 2 reviews");
    expect(answer("performance", "is my productivity better in november than october")).to.contain("8").and.to.contain("3 more");
    expect(answer("performance", "what blocked me in november")).to.contain("Slow laptop").and.to.contain("Waiting for the design").and.not.to.contain("meetings");
    expect(answer("performance", "what did I write about the deadline")).to.contain("10 Nov 2026: Shipped the deadline early");
    expect(find("performance", "why did my score change in november")?.lines.join("\n")).to.contain("Score in October 2026: 6").and.to.contain("Productivity: 8, before 5");
  });

  it("gives the model only what was found, for one topic and for two", () => {
    const plan = (domain: AIDomain, question: string) => planAnswer({ domain, question, analytics: null, currency: "INR", records });
    const one = plan("finance", "why did I spend more on food in november?");
    expect(one.kind).to.equal("model");
    if (one.kind === "model") {
      expect(one.facts.text).to.contain("Food & Dining").and.to.contain("INR");
      expect(one.facts.tokenEstimate).to.be.lessThan(250);
      expect(one.facts.found).to.have.length.greaterThan(3);
    }
    const two = plan("finance", "does my sleep change how much I spend in november?");
    expect(two.kind).to.equal("model");
    if (two.kind === "model") expect(two.facts.text).to.contain("[Finance]").and.to.contain("[Health]").and.to.contain("Sleep in November 2026");
    expect(plan("health", "what dose of melatonin should I take for sleep").kind).to.equal("guardrail");
  });
});
