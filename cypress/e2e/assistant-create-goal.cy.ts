import { todayLocal } from "../../src/features/finance/utils/recurrence";
// Guided creation by chat (goals): reading a message in code, asking only what is missing,
// the plan card, corrections, and that nothing is saved until the user confirms.
import { typedDb } from "../../src/db/dexie";
import { parseDate } from "../../src/features/ai/creation/dates";
import { goalAction } from "../../src/features/ai/creation/actions/goal";
import { creationGrammar, creationJsonSchema } from "../../src/features/ai/creation/grammar";
import { cleanSteps, groundArgs, parseCreationReply } from "../../src/features/ai/creation/interpret";
import { ACTIONS, detectAction } from "../../src/features/ai/creation/registry";
import { answer, correct, startSession } from "../../src/features/ai/creation/session";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics, sayToAssistant } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const today = new Date(2026, 11, 19); // 19 Dec 2026
const ctx = { today, defaultContext: "personal" as const };

describe("Goal creation: reading words in code", () => {
  it("reads dates", () => {
    const cases: [string, string | null][] = [
      ["by 30 September", "2027-09-30"],
      ["on June 5", "2027-06-05"],
      ["2027-01-15", "2027-01-15"],
      ["30 December", "2026-12-30"],
      ["by June", "2027-06-30"],
      ["tomorrow", "2026-12-20"],
      ["next week", "2026-12-26"],
      ["next month", "2027-01-19"],
      ["in 3 months", "2027-03-19"],
      ["in two weeks", "2027-01-02"],
      ["end of the year", "2026-12-31"],
      ["31 February", null],
      ["whenever", null],
    ];
    cases.forEach(([text, expected]) => expect(parseDate(text, today), text).to.equal(expected));
  });

  it("finds goal requests and leaves other sentences alone", () => {
    ["create a goal", "add a new goal to learn guitar", "set up a work goal", "Can you create a goal for me?", "my goal is to read more", "make a goal: save time"].forEach((t) =>
      expect(detectAction(t)?.name, t).to.equal("create_goal"),
    );
    ["how do I create a goal?", "how much did I spend", "add expense 450 lunch", "what is a goal"].forEach((t) =>
      expect(detectAction(t), t).to.equal(undefined),
    );
  });

  it("reads everything given in one message", () => {
    expect(goalAction.fromText("create a goal to run a half marathon by 30 September, high priority", ctx)).to.deep.equal({
      title: "Run a half marathon",
      dueDate: "2027-09-30",
      priority: "high",
    });
    expect(goalAction.fromText("add a work goal: ship the new onboarding next month", ctx)).to.deep.equal({
      title: "Ship the new onboarding",
      dueDate: "2027-01-19",
      context: "work",
    });
    expect(goalAction.fromText("create a goal called Learn guitar for personal", ctx)).to.deep.equal({ title: "Learn guitar", context: "personal" });
    expect(goalAction.fromText("create a goal", ctx)).to.deep.equal({});
    expect(goalAction.fromText("my goal is to read 12 books", ctx)).to.deep.equal({ title: "Read 12 books" });
  });
});

describe("Goal creation: the session", () => {
  it("asks for the name, then goes straight to the plan when the answer has the rest", () => {
    const first = startSession(goalAction, "create a goal", ctx);
    expect(first.kind).to.equal("ask");
    if (first.kind !== "ask") return;
    expect(first.question).to.contain("What is the goal");
    const second = answer(goalAction, first.session, "learn guitar by June, high priority", ctx);
    expect(second.kind).to.equal("review");
    if (second.kind !== "review") return;
    expect(second.session.args).to.include({ title: "Learn guitar", dueDate: "2027-06-30", priority: "high" });
    expect(second.session.items).to.have.length(3);
  });

  it("goes straight to the plan when the first message has the name and the deadline", () => {
    const turn = startSession(goalAction, "create a goal to learn guitar by June", ctx);
    expect(turn.kind).to.equal("review");
  });

  it("asks for the deadline once, accepts a skip, and never asks again", () => {
    const first = startSession(goalAction, "create a goal to learn guitar", ctx);
    expect(first.kind).to.equal("ask");
    if (first.kind !== "ask") return;
    expect(first.question).to.contain("When do you want to be done");
    const next = answer(goalAction, first.session, "skip", ctx);
    expect(next.kind).to.equal("review");
    if (next.kind !== "review") return;
    expect(next.session.args.dueDate).to.equal(undefined);
    expect(goalAction.validate(next.session.args, next.session.items ?? [])).to.deep.equal({ ok: true });
  });

  it("takes a deadline and priority from one reply", () => {
    const first = startSession(goalAction, "create a goal to learn guitar", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const next = answer(goalAction, first.session, "next month, high", ctx);
    if (next.kind !== "review") throw new Error("expected a review");
    expect(next.session.args).to.include({ dueDate: "2027-01-19", priority: "high" });
  });

  it("re-asks when it cannot read the answer, then stops asking about an optional field", () => {
    const first = startSession(goalAction, "create a goal to learn guitar", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const again = answer(goalAction, first.session, "hmm, not sure yet", ctx);
    expect(again.kind).to.equal("ask");
    if (again.kind !== "ask") return;
    expect(again.question).to.contain("didn't catch");
    expect(answer(goalAction, again.session, "dunno really", ctx).kind).to.equal("review");
  });

  it("will not skip the name", () => {
    const first = startSession(goalAction, "create a goal", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    const next = answer(goalAction, first.session, "skip", ctx);
    expect(next.kind).to.equal("ask");
  });

  it("cancels at any step", () => {
    const first = startSession(goalAction, "create a goal", ctx);
    if (first.kind !== "ask") throw new Error("expected a question");
    expect(answer(goalAction, first.session, "never mind", ctx).kind).to.equal("cancel");
  });

  it("fixes values after the plan, confirms on yes, and keeps steps the user edited", () => {
    const turn = startSession(goalAction, "create a goal to learn guitar by June", ctx);
    if (turn.kind !== "review") throw new Error("expected a review");
    const fixed = correct(goalAction, turn.session, "make it high priority", ctx);
    if (fixed.kind !== "review") throw new Error("expected a review");
    expect(fixed.session.args.priority).to.equal("high");
    expect(fixed.changed).to.deep.equal(["priority"]);

    const moved = correct(goalAction, fixed.session, "change the deadline to 1 March", ctx);
    if (moved.kind !== "review") throw new Error("expected a review");
    expect(moved.session.args.dueDate).to.equal("2027-03-01");
    expect(moved.session.items?.[2]).to.contain("1 Mar 2027");

    const edited = { ...moved.session, items: ["My own step", "Another"] };
    const again = correct(goalAction, edited, "rename it to Play in a band", ctx);
    if (again.kind !== "review") throw new Error("expected a review");
    expect(again.session.args.title).to.equal("Play in a band");
    expect(again.session.items).to.deep.equal(["My own step", "Another"]);

    expect(correct(goalAction, again.session, "yes", ctx).kind).to.equal("confirm");
    expect(correct(goalAction, again.session, "cancel", ctx).kind).to.equal("cancel");
    const unclear = correct(goalAction, again.session, "banana", ctx);
    expect(unclear.kind === "review" && unclear.note).to.contain("didn't catch");
  });

  it("validates before anything can be saved", () => {
    expect(goalAction.validate({}, [])).to.have.property("ok", false);
    expect(goalAction.validate({ title: "x".repeat(101) }, [])).to.have.property("ok", false);
    expect(goalAction.validate({ title: "A", dueDate: "2026-02-31" }, [])).to.have.property("ok", false);
    expect(goalAction.validate({ title: "A" }, ["ok", ""])).to.have.property("ok", false);
    expect(goalAction.validate({ title: "A", priority: "high" }, ["one"])).to.deep.equal({ ok: true });
  });
});

describe("Goal creation: what the model says is checked", () => {
  const say = "create a goal to learn guitar by next month";
  it("keeps what the message supports and drops the rest", () => {
    const grounded = groundArgs(
      goalAction,
      { title: "Learn guitar", dueDate: "2027-01-19", priority: "high", context: "work", description: "Buy a guitar" },
      say,
      ctx,
    );
    expect(grounded).to.deep.equal({ title: "Learn guitar", dueDate: "2027-01-19" });
  });
  it("drops an invented title, a date nobody mentioned, and a past date", () => {
    expect(groundArgs(goalAction, { title: "Conquer the world" }, say, ctx)).to.deep.equal({});
    expect(groundArgs(goalAction, { dueDate: "2027-01-19" }, "create a goal to learn guitar", ctx)).to.deep.equal({});
    expect(groundArgs(goalAction, { dueDate: "2020-01-01" }, "create a goal by 1 January 2020", ctx)).to.deep.equal({});
  });
  it("reads a reply strictly and builds a grammar from the registry", () => {
    expect(parseCreationReply('{"action":"create_goal","args":{"title":"A"}}')).to.deep.equal({ action: "create_goal", args: { title: "A" } });
    expect(parseCreationReply("sure, here you go")).to.equal(null);
    expect(creationGrammar(ACTIONS)).to.contain("create-goal ::=").and.to.contain('"\\"none\\""');
    expect(() => JSON.parse(creationJsonSchema(ACTIONS))).not.to.throw();
  });
  it("vets suggested steps", () => {
    expect(cleanSteps('{"steps":["research teachers.","Book a lesson","book a lesson","Practice daily"]}')).to.deep.equal(["Research teachers", "Book a lesson", "Practice daily"]);
    expect(cleanSteps('{"steps":["one","two"]}')).to.equal(null);
    expect(cleanSteps('{"steps":["see https://x.test now","Do it well","Another step","Third step"]}')).to.deep.equal(["Do it well", "Another step", "Third step"]);
  });
});

describe("Goal creation: in the chat", () => {
  const testUser = { email: "create-goal@example.com", name: "Create Goal", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const open = (options: Parameters<typeof visitAssistant>[1] = {}) => {
    clearAnalytics(testUser.email);
    visitAssistant("", options);
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
  };
  const say = (text: string) => sayToAssistant(text);
  const goals = () => cy.wrap(null).then(() => typedDb.goals.toArray());
  const chatCalls = () => cy.window().then((win) => (win as unknown as { __chatCalls?: number }).__chatCalls ?? 0);

  it("asks only what is missing, shows a plan, and saves nothing until Save", () => {
    open({ model: null });
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    say("Read 12 books");
    assistantReplies().last().should("contain.text", "When do you want to be done");
    say("skip");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Read 12 books");
    cy.get('[data-cy="plan-item"]').should("have.length", 3);
    cy.get('[data-cy="plan-steps-source"]').should("contain.text", "template");
    goals().should("have.length", 0);
    chatCalls().should("equal", 0);

    cy.get('[data-cy="plan-confirm"]').click();
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "saved");
    cy.contains("Goal added").should("exist");
    goals().then((list) => {
      expect(list).to.have.length(1);
      expect(list[0]).to.include({ title: "Read 12 books", priority: "medium", status: "active", context: "personal" });
      expect(list[0].milestones).to.have.length(3);
    });
  });

  it("takes everything in one message, accepts a typed fix and a spoken-style yes", () => {
    open({ model: null });
    say("create a goal to learn guitar by next month");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Learn guitar");
    cy.get('[data-cy="plan-field-dueDate"]').should("not.have.value", "");
    assistantReplies().should("have.length", 1); // no questions: the card is the only reply
    say("make it high priority");
    cy.get('[data-cy="plan-field-priority-high"]').should("have.attr", "aria-pressed", "true");
    goals().should("have.length", 0);
    say("yes");
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "saved");
    goals().then((list) => expect(list[0]).to.include({ title: "Learn guitar", priority: "high" }));
  });

  it("lets the card be edited before saving", () => {
    open({ model: null });
    say("create a goal to learn guitar by next month");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').clear().type("Play in a band");
    cy.get('[data-cy="plan-field-context-work"]').click();
    cy.get('[data-cy="plan-item-remove"]').first().click();
    cy.get('[data-cy="plan-item"]').should("have.length", 2);
    cy.get('[data-cy="plan-item-add"]').click();
    cy.get('[data-cy="plan-item"]').last().type("Book a lesson");
    cy.get('[data-cy="plan-confirm"]').click();
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "saved");
    goals().then((list) => {
      expect(list[0]).to.include({ title: "Play in a band", context: "work" });
      expect(list[0].milestones?.map((m) => m.title)).to.include("Book a lesson");
    });
  });

  it("stops on cancel and saves nothing", () => {
    open({ model: null });
    say("create a goal");
    say("never mind");
    assistantReplies().last().should("contain.text", "won't create");
    cy.get('[data-cy="plan-card"]').should("not.exist");
    say("create a goal to nap by tomorrow");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-cancel"]').click();
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "cancelled");
    goals().should("have.length", 0);
  });

  it("still answers a question asked in the middle of a creation", () => {
    open({ model: null });
    say("create a goal");
    say("How much did I spend this month?");
    assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
    say("Learn Spanish");
    assistantReplies().last().should("contain.text", "When do you want to be done");
  });

  it("uses the on-device model to read the message and suggest steps, and code checks both", () => {
    // The same day next month, or its last day when that month is shorter.
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
    const nextMonth = todayLocal(new Date(now.getFullYear(), now.getMonth() + 1, Math.min(now.getDate(), last)));
    const reading = `{"action":"create_goal","args":{"title":"Learn Spanish","dueDate":"${nextMonth}","priority":"high","context":"work"}}`;
    const steps = '{"steps":["Pick a course","Practice daily","Talk to a native speaker","Take a test"]}';
    open({
      engine: {
        replies: ["Food went up."],
        replyWhen: [
          { system: /You read one message/, reply: reading },
          { system: /Suggest 3 to 5/, reply: steps },
        ],
        tokenDelayMs: 5,
      },
    });
    say("Why did my spending change?");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
    say("create a goal to learn Spanish by next month");
    cy.get('[data-cy="plan-card"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Learn Spanish");
    // "work" was not in the message, so the model's guess is dropped; the date is, so it stays.
    cy.get('[data-cy="plan-field-context-personal"]').should("have.attr", "aria-pressed", "true");
    cy.get('[data-cy="plan-field-dueDate"]').should("have.value", nextMonth);
    cy.get('[data-cy="plan-item"]').should("have.length", 4);
    cy.get('[data-cy="plan-steps-source"]').should("contain.text", "on-device model");
    goals().should("have.length", 0);
    cy.get('[data-cy="plan-confirm"]').click();
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "saved");
  });

  it("falls back to the template when the model's steps are unusable", () => {
    open({
      engine: {
        replies: ["Food went up."],
        replyWhen: [
          { system: /You read one message/, reply: "not json" },
          { system: /Suggest 3 to 5/, reply: "also not json" },
        ],
        tokenDelayMs: 5,
      },
    });
    say("Why did my spending change?");
    assistantReplies().last().should("have.attr", "data-cy-source", "model");
    say("create a goal to learn Spanish by next month");
    cy.get('[data-cy="plan-card"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Learn Spanish");
    cy.get('[data-cy="plan-item"]').should("have.length", 3);
    cy.get('[data-cy="plan-steps-source"]').should("contain.text", "template");
  });
});
