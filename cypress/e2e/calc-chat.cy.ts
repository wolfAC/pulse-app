// The calculation engine inside the assistant: what gets planned as a calculation, and the chat end to end.
import { typedDb } from "../../src/db/dexie";
import type { AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { planAnswer } from "../../src/features/ai/utils/answer-planner";
import {
  assistantReplies,
  clearAnalytics,
  financeAnalytics,
  seedFinanceAnalytics,
  visitAssistant,
  waitForAnalytics,
} from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

describe("Calc: planning", () => {
  const analytics: AnalyticsInput = { finance: financeAnalytics as AnalyticsInput["finance"] };
  const plan = (question: string, calc = true) => planAnswer({ domain: "finance", question, analytics, calc });

  it("answers plain arithmetic in code, with no data and no model", () => {
    const p = planAnswer({ domain: "finance", question: "what is 18% of 4500", analytics: null, calc: true });
    expect(p.kind).to.equal("calc");
    if (p.kind === "calc") {
      expect(p.arithmetic).to.be.a("string");
      expect(p.model).to.equal(null);
    }
  });

  it("sends calculation questions to the interpreter, keeping the model plan as the fallback", () => {
    ["average food spend per week last month", "how much would I save if I cut shopping by 20%", "top 3 merchants this year"].forEach((q) => {
      const p = plan(q);
      expect(p.kind, q).to.equal("calc");
      if (p.kind === "calc") {
        expect(p.arithmetic, q).to.equal(undefined);
        expect(p.model?.kind, q).to.equal("model");
      }
    });
  });

  it("leaves quick answers and everything else where they were", () => {
    expect(plan("how much did I spend this month?").kind).to.equal("shortcut");
    expect(plan("hello").kind).to.equal("help");
    expect(plan("why did my spending change").kind).to.not.equal("calc");
  });

  it("does nothing different when the engine is off", () => {
    expect(plan("what is 18% of 4500", false).kind).to.equal("model");
    expect(plan("average food spend per week last month", false).kind).to.equal("model");
  });
});

describe("Calc: in the chat", () => {
  const testUser = { email: "calc-chat@example.com", name: "Calc Chat", pin: "123456" };
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastMonthDay = (day: number) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - 1, day);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`;
  };

  let counter = 0;
  const seed = (day: number, amount: number, category = "Food & Dining") => {
    counter += 1;
    const now = Date.now();
    return typedDb.transactions.add({
      id: `calc-chat-${counter}`,
      userEmail: testUser.email,
      type: "expense",
      amount,
      category,
      transactionDate: new Date(lastMonthDay(day)).toISOString(),
      counterParty: "Shop",
      source: "manual",
      context: "personal",
      createdAt: now,
      updatedAt: now,
      syncStatus: "pending",
      deleted: false,
      syncVersion: 1,
    } as never);
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  // Only the largest model is allowed to read questions into calculations (see CALC_MIN_PARAMS_B).
  const THREE_B = "Qwen2.5-3B-Instruct-q4f16_1-MLC";
  const open = (replies: string[], model: string = THREE_B) => {
    cy.wrap(null).then(async () => {
      await seed(3, 1200);
      await seed(9, 300);
      await seed(12, 800, "Shopping");
    });
    clearAnalytics(testUser.email);
    visitAssistant("", { engine: { replies, tokenDelayMs: 5 }, model });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
  };

  const say = (text: string) => cy.get('[data-cy="assistant-input"]').type(`${text}{enter}`);
  const chatCalls = () => cy.window().then((win) => (win as unknown as { __chatCalls?: number }).__chatCalls ?? 0);

  it("answers from the transactions without the model, and gives it only what was found when it has to explain", () => {
    open(["You ordered in more often."]);
    say("how much did I spend on food last month");
    assistantReplies().last().should("have.attr", "data-cy-source", "shortcut").and("contain.text", "Food & Dining: ₹1,500");
    chatCalls().should("equal", 0);

    say("why did I spend so much on food last month");
    assistantReplies().last().should("contain.text", "You ordered in more often.").find('[data-cy="chat-found"]').should("contain.text", "Food & Dining").and("contain.text", "1,500");
    // Only what is about food (what the model gets is checked in assistant-search).
    assistantReplies().last().find('[data-cy="chat-found"]').should("not.contain.text", "Shopping");
  });

  it("works out averages, shares and what-ifs with the 1.5B model, without asking it", () => {
    open(["should not be used"], "Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
    say("what if I cut shopping by 50% last month");
    assistantReplies().last().should("have.attr", "data-cy-source", "calc").and("contain.text", "400");
    assistantReplies().last().find('[data-cy="calc-caption"]').should("contain.text", "Shopping");
    say("average shopping payment last month");
    assistantReplies().last().should("have.attr", "data-cy-source", "calc").and("contain.text", "800");
    chatCalls().should("equal", 0);
  });

  it("does plain arithmetic without calling the model", () => {
    open(["should not be used"]);
    say("what is 18% of 4500");
    assistantReplies().last().should("have.attr", "data-cy-source", "calc");
    assistantReplies().last().should("contain.text", "810");
    assistantReplies().last().find('[data-cy="calc-caption"]').should("not.exist");
    assistantReplies().last().should("contain.text", "no AI used");
    chatCalls().should("equal", 0);
  });

  it("answers from the model's spec with exact figures, and shows how it was read", () => {
    open(['{"op":"sum","measure":"expense","category":"Food & Dining","period":"last_month"}']);
    say("how much did I splurge on dining in the previous month in total");
    assistantReplies().last().should("have.attr", "data-cy-source", "calc");
    assistantReplies().last().should("contain.text", "1,500");
    assistantReplies().last().find('[data-cy="calc-caption"]').should("contain.text", "Food");
    assistantReplies().last().find('[data-cy="calc-steps"] summary').should("contain.text", "Show calculation").click();
    assistantReplies().last().find('[data-cy="calc-steps"] li').should("have.length.greaterThan", 0);
    chatCalls().should("be.gte", 1);
  });

  it("uses the old path when the model's reply is not a usable spec", () => {
    open(["sorry, I cannot do that", "Food was the biggest category."]);
    say("compare my food total with my shopping total");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
    assistantReplies().last().should("contain.text", "Food was the biggest category.");
    assistantReplies().last().find('[data-cy="calc-detail"]').should("not.exist");
  });

  it("uses the old path when the spec names a category the user does not have", () => {
    open(['{"op":"sum","measure":"expense","category":"Spaceships","period":"last_month"}', "I can't see that category."]);
    say("total spending on spaceships last month");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
    assistantReplies().last().should("not.contain.text", "Spaceships");
  });

  it("uses the old path when the model says it cannot express the question", () => {
    open(['{"op":"unsupported"}', "Here is a general answer."]);
    say("compare totals across everything I own");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
  });

  it("keeps a smaller model on the ordinary path, with plain arithmetic still instant", () => {
    open(['{"op":"sum","measure":"expense","category":"Food & Dining","period":"last_month"}'], "Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
    say("how much did I splurge on dining in the previous month in total");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
    assistantReplies().last().find('[data-cy="calc-detail"]').should("not.exist");
    say("what is 18% of 4500");
    assistantReplies().last().should("have.attr", "data-cy-source", "calc");
    assistantReplies().last().should("contain.text", "810");
  });
});
