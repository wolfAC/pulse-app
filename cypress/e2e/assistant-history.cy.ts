// Assistant chat history: conversations are saved on this device after each exchange, listed in a
// sheet, reopened (with unfinished cards closed), deleted one by one or all at once, and survive a reload.
import { typedDb } from "../../src/db/dexie";
import { chatTitle, fromStored, isSettled, toStored } from "../../src/features/ai/utils/chat-history";
import type { ChatMessage } from "../../src/features/ai/hooks/use-assistant-chat";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics, sayToAssistant } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

describe("Assistant history: reading and writing", () => {
  const msg = (over: Partial<ChatMessage>): ChatMessage => ({ id: "m", role: "assistant", content: "hi", ...over });

  it("titles a conversation by the first thing said", () => {
    expect(chatTitle([msg({ role: "user", content: "  create   a goal\nto learn guitar " })])).to.equal("create a goal to learn guitar");
    expect(chatTitle([msg({ role: "user", content: "x".repeat(100) })])).to.have.length(60).and.to.match(/…$/);
    expect(chatTitle([])).to.equal("New chat");
  });

  it("saves only settled conversations that have a question", () => {
    expect(isSettled([])).to.equal(false);
    expect(isSettled([msg({ role: "assistant" })])).to.equal(false);
    expect(isSettled([msg({ role: "user" }), msg({ streaming: true })])).to.equal(false);
    expect(isSettled([msg({ role: "user" }), msg({ scanning: true })])).to.equal(false);
    expect(isSettled([msg({ role: "user" }), msg({})])).to.equal(true);
  });

  it("drops live-only fields and closes cards that were waiting for a decision", () => {
    const messages: ChatMessage[] = [
      msg({ id: "u", role: "user", content: "create a goal" }),
      msg({
        id: "a",
        streaming: false,
        startedAt: 5,
        plan: { action: "create_goal", args: { title: "Read" }, items: ["a"], status: "open", modelUsed: false },
      }),
      msg({ id: "b", plan: { action: "create_goal", args: { title: "Done" }, items: [], status: "saved", modelUsed: false } }),
    ];
    const stored = toStored(messages);
    expect(stored[1]).not.to.have.property("startedAt");
    expect(stored[1]).not.to.have.property("streaming");
    const back = fromStored({ id: "c", userEmail: "x", domain: "performance", title: "t", messages: stored, createdAt: 1, updatedAt: 2 });
    expect(back[1].plan?.status).to.equal("cancelled");
    expect(back[2].plan?.status).to.equal("saved");
  });
});

describe("Assistant history: in the chat", () => {
  const testUser = { email: "history@example.com", name: "History", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const open = () => {
    clearAnalytics(testUser.email);
    visitAssistant("", { model: null });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
  };
  const say = (text: string) => sayToAssistant(text);
  const openHistory = () => cy.get('[data-cy="assistant-history"]').click();
  // The conversation is written a moment after the exchange settles, so poll instead of reading once.
  const savedCount = (count: number, attemptsLeft = 30): void => {
    cy.wrap(null).then(() => typedDb.aiChats.count()).then((n) => {
      if (n === count) return;
      if (attemptsLeft <= 0) throw new Error(`expected ${count} saved conversations, found ${n}`);
      cy.wait(250);
      savedCount(count, attemptsLeft - 1);
    });
  };
  const saved = () => cy.wrap(null).then(() => typedDb.aiChats.toArray());

  it("saves a conversation, then lists it in the history sheet", () => {
    open();
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    savedCount(1);
    saved().then((rows) => {
      expect(rows[0]).to.include({ title: "create a goal", domain: "finance", userEmail: testUser.email });
      expect(rows[0].messages).to.have.length(2);
    });
    openHistory();
    cy.get('[data-cy="history-item"]').should("have.length", 1).and("contain.text", "create a goal").and("contain.text", "Finance");
  });

  it("starts a new chat, keeps the old one, and reopens it with the thread restored", () => {
    open();
    say("create a goal");
    say("Read 12 books");
    say("skip");
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    savedCount(1);

    cy.get('[data-cy="assistant-add-button"]').click();
    cy.get('[data-cy="assistant-empty"]').should("exist");
    cy.get('[data-cy="plan-card"]').should("not.exist");

    openHistory();
    cy.get('[data-cy="history-item"]').should("have.length", 1);
    cy.get('[data-cy="history-open"]').click();
    cy.get('[data-cy="chat-thread"]').should("exist");
    assistantReplies().first().should("contain.text", "What is the goal");
    // The card was still open when saved, so it comes back closed: Save would act on stale values.
    cy.get('[data-cy="plan-card"]').should("not.exist");
    cy.get('[data-cy="plan-result"]').should("have.attr", "data-cy-status", "cancelled");
    cy.get('[data-cy="history-sheet"]').should("not.exist");
  });

  it("keeps adding to the same conversation instead of saving a copy", () => {
    open();
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    savedCount(1);
    say("Read 12 books");
    assistantReplies().last().should("contain.text", "When do you want to be done");
    cy.wait(900);
    savedCount(1);
    saved().then((rows) => expect(rows[0].messages).to.have.length(4));
  });

  it("survives a reload", () => {
    open();
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    savedCount(1);
    visitAssistant("", { model: null });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    openHistory();
    cy.get('[data-cy="history-item"]', { timeout: 10000 }).should("have.length", 1).and("contain.text", "create a goal");
  });

  it("deletes one conversation after asking, and shows the empty state", () => {
    open();
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    savedCount(1);
    openHistory();
    cy.get('[data-cy="history-delete"]').click();
    cy.get('[data-cy="history-confirm-cancel"]').click();
    cy.get('[data-cy="history-confirm-cancel"]').should("not.exist");
    savedCount(1);
    cy.get('[data-cy="history-delete"]').click();
    cy.get('[data-cy="history-confirm-delete"]').click();
    cy.contains("Conversation deleted").should("exist");
    savedCount(0);
    cy.get('[data-cy="history-empty"]').should("exist");
    // The conversation that was open is closed too, so nothing keeps re-saving it.
    // The "deleted" toast sits over the sheet's buttons for a few seconds, so click through it.
    cy.get('[data-cy="history-new"]').click({ force: true });
    cy.get('[data-cy="assistant-empty"]').should("exist");
  });

  it("clears every conversation", () => {
    open();
    say("create a goal");
    assistantReplies().last().should("contain.text", "What is the goal");
    cy.get('[data-cy="assistant-add-button"]').click();
    say("create a budget");
    assistantReplies().last().should("exist");
    savedCount(2);
    openHistory();
    cy.get('[data-cy="history-item"]').should("have.length", 2);
    cy.get('[data-cy="history-clear"]').click();
    cy.get('[data-cy="history-confirm-delete"]').click();
    cy.contains("History cleared").should("exist");
    savedCount(0);
  });
});
