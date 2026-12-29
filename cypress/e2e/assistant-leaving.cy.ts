// The assistant goes on while another screen is open, and tells the person through the system when it is done.
import { clearIDB, createAndLoginUser } from "../support/constants";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics } from "../support/assistant";

describe("Assistant: leaving in the middle of an answer", () => {
  const testUser = { email: "assistant-leaving@example.com", name: "Leaving Tester", pin: "123456" };
  const ANSWER = "Food went up because you ate out more often than in the months before, mostly on weekends.";

  /** Stands in for the Android side (MainActivity.kt). `opened` is the chat of a tapped notification. */
  const phone = { opened: "", notes: [] as { title: string; body: string; path: string }[], working: 0 };

  function ask() {
    clearAnalytics(testUser.email);
    visitAssistant("", { engine: { replies: [ANSWER], tokenDelayMs: 250 } });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the screen reads the numbers again, nothing visible changes
    cy.window().then((win) => {
      Object.assign(win, {
        PulseNative: {
          answerStarted: () => void phone.working++,
          answerEnded: () => void phone.working--,
          notifyAnswer: (title: string, body: string, path: string) => void phone.notes.push({ title, body, path }),
          takeOpenedPath: () => {
            const path = phone.opened;
            phone.opened = "";
            return path;
          },
        },
      });
    });
    cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
    assistantReplies().last().should("contain.text", "Food went");
  }

  beforeEach(() => {
    Object.assign(phone, { opened: "", notes: [], working: 0 });
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("keeps the conversation and finishes the answer on another screen", () => {
    ask();
    cy.get('a[href="/finance"]').first().click();
    cy.contains("h1", "Finance").should("exist");
    cy.wait(1000);
    cy.get('a[href="/assistant"]').first().click();
    cy.contains('[data-cy="chat-message"]', "Why is my spending changing?").should("exist");
    assistantReplies().should("have.length", 1).last().should("contain.text", "mostly on weekends.");
  });

  it("notifies through the phone once the answer is ready, and a tap opens that chat", () => {
    ask();
    cy.get('a[href="/finance"]').first().click();
    cy.contains("h1", "Finance").should("exist");
    cy.wrap(phone).its("notes").should("have.length", 1);
    cy.wrap(phone).its("working").should("eq", 0);
    cy.location("pathname").should("eq", "/finance");
    cy.window().then((win) => {
      const [note] = phone.notes;
      expect(note.title).to.equal("Finance: your answer is ready");
      expect(note.body).to.contain("Food went up");
      expect(note.path).to.match(/^\/assistant\?domain=finance&chat=[\w-]+$/);
      phone.opened = note.path;
      (win as unknown as { __zensoOpen: () => void }).__zensoOpen();
    });
    cy.location("pathname").should("eq", "/assistant");
    assistantReplies().last().should("contain.text", "mostly on weekends.");
  });

  it("opens the right chat from a notification after the app was restarted", () => {
    ask();
    cy.get('a[href="/finance"]').first().click();
    cy.wrap(phone).its("notes").should("have.length", 1);
    cy.wait(500); // written to the device
    cy.then(() => visitAssistant(phone.notes[0].path.slice("/assistant".length)));
    cy.contains('[data-cy="chat-message"]', "Why is my spending changing?").should("exist");
    assistantReplies().last().should("contain.text", "mostly on weekends.");
    cy.location("search").should("eq", "?domain=finance");
  });

  it("says nothing while the person is looking at the chat, and ignores addresses that are not the assistant's", () => {
    ask();
    assistantReplies().last().should("contain.text", "mostly on weekends.");
    assistantReplies().last().find('[data-cy="chat-elapsed"]').should("contain.text", "Answered in");
    assistantReplies().last().find('[data-cy="chat-time"]').invoke("text").should("match", /^\d{1,2} \w+, \d{1,2}:\d{2}.(am|pm)$/i);
    cy.wait(1000);
    cy.wrap(phone).its("notes").should("have.length", 0);
    cy.window().then((win) => {
      phone.opened = "/settings?pop=clear";
      (win as unknown as { __zensoOpen: () => void }).__zensoOpen();
    });
    cy.wait(500);
    cy.location("pathname").should("eq", "/assistant");
  });
});
