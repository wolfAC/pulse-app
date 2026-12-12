import { typedDb } from "../../src/db/dexie";
import { planAnswer } from "../../src/features/ai/utils/answer-planner";
import {
  buildCategoryMessages,
  isAddTransactionRequest,
  parseCategoryReply,
  parseTransactionDraft,
  validateDraft,
  type TransactionDraft,
} from "../../src/features/ai/utils/transaction-draft";
import { assistantReplies, visitAssistant } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const NOW = new Date(2026, 5, 15, 10, 0, 0); // 15 June 2026, local time

const parse = (q: string, rules: Record<string, string> = {}) => {
  const r = parseTransactionDraft(q, { now: NOW, rules });
  if (!r.ok) throw new Error(`expected a draft for: ${q}`);
  return r.draft;
};

describe("Assistant: add a transaction by chat (parsing)", () => {
  it("tells logging requests apart from questions about the data", () => {
    ["Add expense 450 lunch at Swiggy", "I spent 200 on coffee yesterday", "log income 50000 salary", "I paid 1200 to Raj", "Can you add expense 450 for lunch"].forEach((q) => {
      expect(isAddTransactionRequest(q), q).to.equal(true);
    });
    [
      "How much did I spend on food this month?",
      "Why did I spend 200 more than last month?",
      "What is my savings rate?",
      "Did I add an expense yesterday?",
      "Add some context to my spending",
    ].forEach((q) => {
      expect(isAddTransactionRequest(q), q).to.equal(false);
    });
  });

  it("the planner routes a logging request to a draft only on the finance tab", () => {
    expect(planAnswer({ domain: "finance", question: "Add expense 450 for lunch", analytics: null }).kind).to.equal("add_transaction");
    expect(planAnswer({ domain: "health", question: "Add expense 450 for lunch", analytics: null }).kind).not.to.equal("add_transaction");
  });

  it("still refuses advice before drafting", () => {
    expect(planAnswer({ domain: "finance", question: "Add 5000 to my mutual fund, should I invest more?", analytics: null }).kind).to.equal("guardrail");
  });

  it("reads amount, merchant, date and category from the sentence", () => {
    const d = parse("Add expense 450 lunch at Swiggy yesterday");
    expect(d).to.include({ type: "expense", amount: 450, counterParty: "Swiggy", date: "2026-06-14", category: "Food & Dining", categorySource: "keywords" });
  });

  it("understands income, currency symbols, commas and k", () => {
    expect(parse("received salary ₹85,000").amount).to.equal(85000);
    expect(parse("received salary ₹85,000").type).to.equal("income");
    expect(parse("received salary ₹85,000").category).to.equal("Salary");
    expect(parse("spent 2.5k on shopping").amount).to.equal(2500);
    expect(parse("I spent 99.50 on coffee").amount).to.equal(99.5);
  });

  it("handles today, the day before yesterday and an explicit date", () => {
    expect(parse("spent 100 on tea").date).to.equal("2026-06-15");
    expect(parse("spent 100 on tea day before yesterday").date).to.equal("2026-06-13");
    expect(parse("spent 100 on tea on 2026-05-02").date).to.equal("2026-05-02");
  });

  it("asks for the amount instead of guessing one", () => {
    const r = parseTransactionDraft("add expense for lunch", { now: NOW });
    expect(r.ok).to.equal(false);
    if (!r.ok) expect(r.reply).to.contain("How much");
  });

  it("leaves the category empty when it cannot tell", () => {
    const d = parse("spent 300 on stuff");
    expect(d.category).to.equal("");
    expect(d.categorySource).to.equal("none");
  });

  it("uses a saved merchant rule before keywords, and only if the category is allowed", () => {
    expect(parse("spent 120 at Raj", { raj: "Education" })).to.include({ category: "Education", categorySource: "memory" });
    expect(parse("spent 120 at Raj", { raj: "Salary" }).category).to.equal("");
    expect(parse("lunch 120 at Raj", { raj: "Shopping" }).category).to.equal("Shopping");
  });

  it("uses work categories in the work context", () => {
    const r = parseTransactionDraft("spent 900 on software", { now: NOW, context: "work" });
    expect(r.ok && r.draft.category).to.equal("");
  });

  it("accepts a model category only when it is exactly one of the options", () => {
    const options = ["Food & Dining", "Transportation", "Other"];
    expect(parseCategoryReply("Transportation.", options)).to.equal("Transportation");
    expect(parseCategoryReply('"food & dining"', options)).to.equal("Food & Dining");
    expect(parseCategoryReply("Probably groceries", options)).to.equal(null);
    expect(buildCategoryMessages("coffee", "expense", options)[0].content).to.contain("Transportation");
  });

  it("validates before saving", () => {
    const good: TransactionDraft = { type: "expense", amount: 450, category: "Food & Dining", date: "2026-06-14", context: "personal", categorySource: "keywords" };
    expect(validateDraft(good).ok).to.equal(true);
    expect(validateDraft({ ...good, amount: 0 }).ok).to.equal(false);
    expect(validateDraft({ ...good, amount: Number.NaN }).ok).to.equal(false);
    expect(validateDraft({ ...good, category: "" }).ok).to.equal(false);
    expect(validateDraft({ ...good, category: "Salary" }).ok).to.equal(false);
    expect(validateDraft({ ...good, date: "" }).ok).to.equal(false);
  });
});

describe("Assistant: add a transaction by chat (in the app)", () => {
  const testUser = { email: "assistant-tx@example.com", name: "Tx Tester", pin: "123456" };

  const rows = () => cy.wrap(null).then(() => typedDb.transactions.where("userEmail").equals(testUser.email).filter((t) => !t.deleted).toArray());
  const ask = (text: string) => cy.get('[data-cy="assistant-input"]').type(`${text}{enter}`);

  beforeEach(() => {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
    visitAssistant();
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
  });

  it("shows a draft, saves nothing until confirmed, then writes one transaction", () => {
    ask("Add expense 450 lunch at Swiggy yesterday");
    cy.get('[data-cy="draft-card"]').should("exist");
    cy.get('[data-cy="draft-amount"]').should("have.value", "450");
    cy.get('[data-cy="draft-party"]').should("have.value", "Swiggy");
    cy.get('[data-cy="draft-category"]').should("contain.text", "Food & Dining");
    assistantReplies().last().should("have.attr", "data-cy-source", "draft");
    rows().should("have.length", 0);
    cy.get('[data-cy="assistant-load-card"]').should("not.exist");

    cy.get('[data-cy="draft-confirm"]').click();
    cy.contains("Transaction added").should("exist");
    cy.get('[data-cy="draft-result"]').should("have.attr", "data-cy-status", "saved");
    rows().then((list) => {
      expect(list).to.have.length(1);
      expect(list[0]).to.include({ amount: 450, category: "Food & Dining", type: "expense", counterParty: "Swiggy" });
    });
  });

  it("saves nothing when cancelled", () => {
    ask("Add expense 450 lunch at Swiggy");
    cy.get('[data-cy="draft-cancel"]').click();
    cy.get('[data-cy="draft-result"]').should("have.attr", "data-cy-status", "cancelled");
    rows().should("have.length", 0);
  });

  it("asks for the amount when it is missing and shows no card", () => {
    ask("add expense for lunch");
    assistantReplies().last().should("contain.text", "How much");
    cy.get('[data-cy="draft-card"]').should("not.exist");
  });

  it("blocks confirming until a category is picked, and the edited amount is what is saved", () => {
    ask("spent 300 on stuff");
    cy.get('[data-cy="draft-confirm"]').should("be.disabled");
    cy.get('[data-cy="draft-category"]').click();
    cy.contains('[role="option"]', "Shopping").click();
    // Let the category choice settle (and the dropdown close) before touching the amount.
    cy.get('[data-cy="draft-category"]').should("contain.text", "Shopping");
    cy.get('[role="listbox"]').should("not.exist");
    cy.get('[data-cy="draft-confirm"]').should("not.be.disabled");
    cy.get('[data-cy="draft-amount"]').clear().should("have.value", "").type("350");
    cy.get('[data-cy="draft-confirm"]').should("not.be.disabled").click();
    cy.contains("Transaction added").should("exist");
    rows().then((list) => expect(list[0]).to.include({ amount: 350, category: "Shopping" }));
  });

  it("remembers a category the user picked and uses it for the same merchant next time", () => {
    ask("paid 300 to Raj");
    cy.get('[data-cy="draft-category"]').click();
    cy.contains('[role="option"]', "Education").click();
    cy.get('[data-cy="draft-confirm"]').click();
    cy.contains("Rule saved").should("exist");
    cy.wrap(null)
      .then(() => typedDb.aiMemory.where("userEmail").equals(testUser.email).toArray())
      .then((list) => {
        expect(list.filter((m) => m.kind === "category_rule" && !m.deleted)).to.have.length(1);
        expect(list[0]).to.include({ subject: "raj", content: "Education" });
      });

    ask("spent 120 at Raj");
    cy.get('[data-cy="draft-card"]').should("have.length", 1);
    cy.get('[data-cy="draft-card"] [data-cy="draft-category"]').should("contain.text", "Education");
    cy.contains("Category from a rule you saved").should("exist");
  });

  it("does not treat a question about spending as a transaction", () => {
    ask("How much did I spend on lunch?");
    cy.get('[data-cy="draft-card"]').should("not.exist");
    assistantReplies().last().should("not.have.attr", "data-cy-source", "draft");
  });
});
