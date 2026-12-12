import { clearIDB, createAndLoginUser } from "../support/constants";
import {
  assistantReplies,
  clearAnalytics,
  patchPrefs,
  seedFinanceAnalytics,
  visitAssistant,
  waitForAnalytics,
} from "../support/assistant";

describe("Assistant: chat and on-device model", () => {
  const testUser = { email: "assistant-test@example.com", name: "Assistant Tester", pin: "123456" };
  const FIFTEEN_B = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
  const THREE_B = "Qwen2.5-3B-Instruct-q4f16_1-MLC";
  const HALF_B = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";

  function blockFirestore() {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
  }

  /** Opens the assistant with data, after the app has finished its own analytics start-up run. */
  function openWithData(query = "", options: Parameters<typeof visitAssistant>[1] = {}) {
    clearAnalytics(testUser.email);
    visitAssistant(query, options);
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    // The screen re-reads the data through the Dexie bridge; there is nothing visible to wait for.
    cy.wait(800);
  }

  beforeEach(() => {
    blockFirestore();
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  describe("answers", () => {
    it("answers a common question straight from the data, without loading a model", () => {
      openWithData();
      cy.contains('[data-cy="assistant-suggestion"]', "How much did I spend this month?").click();
      assistantReplies().last().should("contain.text", "62,000");
      assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
      cy.get('[data-cy="chat-source"]').should("contain.text", "No AI model was used");
      cy.get('[data-cy="assistant-load-card"]').should("not.exist");
      cy.window().its("__loadedModel").should("be.undefined");
    });

    it("refuses advice questions without using the model", () => {
      openWithData();
      cy.get('[data-cy="assistant-input"]').type("What is my tax liability this year?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "guardrail");
      assistantReplies().last().should("contain.text", "can't give tax");
      cy.get('[data-cy="assistant-load-card"]').should("not.exist");
    });

    it("says so when there is no data yet", () => {
      visitAssistant();
      cy.get('[data-cy="assistant-input"]', { timeout: 15000 }).type("Why is my spending changing?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "no_data");
      assistantReplies().last().should("contain.text", "don't have any finance numbers");
    });

    it("asks for the model on an open question, then answers it after setup", () => {
      openWithData("", { engine: { replies: ["Food is your biggest category."] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      cy.get('[data-cy="assistant-load-card"]').should("contain.text", "Why is my spending changing?");
      cy.get('[data-cy="assistant-load"]').click();
      assistantReplies().last().should("contain.text", "Food is your biggest category.");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
      cy.get('[data-cy="chat-source"]').should("contain.text", "on-device model");
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
      // Once loaded the card is gone and later questions go straight to the model.
      cy.get('[data-cy="assistant-load-card"]').should("not.exist");
    });

    it("stops generation when Stop is pressed", () => {
      openWithData("", { engine: { replies: ["one two three four five six seven eight"], tokenDelayMs: 500 } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      cy.get('[data-cy="assistant-load"]').click();
      cy.get('[data-cy="assistant-stop"]', { timeout: 10000 }).click();
      assistantReplies().last().should("contain.text", "Stopped.");
      assistantReplies().last().should("not.contain.text", "eight");
      cy.get('[data-cy="assistant-send"]').should("exist");
    });

    it("retries once when a number cannot be verified, then accepts a good answer", () => {
      openWithData("", {
        engine: { replies: ["You spent 99,999 in total.", "Food is your biggest category at 18,000."] },
      });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      cy.get('[data-cy="assistant-load"]').click();
      assistantReplies().last().should("contain.text", "18,000");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
      // Two calls for the question (first answer rejected, retry accepted). The dashboard summary
      // writer may add a later call once the model is ready, so this is a lower bound.
      cy.window().its("__chatCalls").should("be.gte", 2);
    });

    it("shows the data itself when the retry is not verifiable either", () => {
      openWithData("", { engine: { replies: ["You spent 99,999 in total."] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      cy.get('[data-cy="assistant-load"]').click();
      assistantReplies().last().should("have.attr", "data-cy-source", "fallback");
      assistantReplies().last().should("contain.text", "Expenses: 62000").and("not.contain.text", "99,999");
      cy.get('[data-cy="chat-source"]').should("contain.text", "couldn't be checked");
    });

    it("still answers simple questions and explains when the model cannot run", () => {
      openWithData("", { engine: false, noGpu: true });
      cy.contains('[data-cy="assistant-suggestion"]', "What is my savings rate?").click();
      assistantReplies().last().should("contain.text", "27%");
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "unavailable");
      cy.get('[data-cy="assistant-open-setup"]').click();
      cy.get('[data-cy="assistant-unsupported"]').should("contain.text", "WebGPU");
    });
  });

  describe("device-based model suggestion", () => {
    function openSetup(options: Parameters<typeof visitAssistant>[1] = {}) {
      visitAssistant("", options);
      cy.get('[data-cy="assistant-open-setup"]', { timeout: 15000 }).click();
    }

    it("recommends a model before any check and loads the recommended one", () => {
      openSetup();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 })
        .should("have.attr", "data-cy-label", "recommended")
        .and("be.checked");
      cy.get('[data-cy="assistant-load"]').click();
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
      cy.get('[data-cy="assistant-load-card"]').should("not.exist");
    });

    it("measures the device and shows time estimates and updated labels", () => {
      openSetup();
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      // 0.5B measured at 20 tokens/s: recommended; 1.5B projects to 6.7 (slow); 3B to 3.3.
      cy.get(`[data-cy="model-option"][data-cy-label="recommended"]`, { timeout: 10000 }).should("have.length", 1);
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("have.attr", "data-cy-label", "works_slow");
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).should("have.attr", "data-cy-label", "not_recommended");
      cy.get('[data-cy="model-estimate"]').should("have.length", 3);
      cy.get('[data-cy="model-estimate"]').first().should("contain.text", "First words in");
      cy.get('[data-cy="check-device"]').should("contain.text", "Check again");

      // The speed check is saved, so it survives a reload.
      visitAssistant();
      cy.get('[data-cy="assistant-open-setup"]', { timeout: 15000 }).click();
      cy.get('[data-cy="model-estimate"]', { timeout: 10000 }).should("have.length", 3);
    });

    it("warns when the user overrides the recommendation", () => {
      openSetup();
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      cy.get('[data-cy="model-estimate"]', { timeout: 10000 }).should("have.length", 3);
      cy.get('[data-cy="model-override-warning"]').should("not.exist");
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).check();
      cy.get('[data-cy="model-override-warning"]').should("be.visible");
    });

    it("stops offering a model after a crash during its load, and anything larger", () => {
      // Simulate the app being killed while loading the 1.5B model.
      patchPrefs({ aiLoadingModelId: FIFTEEN_B });
      openSetup();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 }).should(
        "have.attr",
        "data-cy-label",
        "unavailable",
      );
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).should("have.attr", "data-cy-label", "unavailable");
      cy.get(`[data-cy="model-option"][data-cy-model="${HALF_B}"]`)
        .should("have.attr", "data-cy-label", "recommended")
        .and("be.checked");
    });

    it("records a load failure that points at the device, but not a network error", () => {
      openSetup({ engine: { loadError: "Network request failed" } });
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Network");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("have.attr", "data-cy-label", "recommended");

      openSetup({ engine: { loadError: "Out of memory: GPU device lost" } });
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Out of memory");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("have.attr", "data-cy-label", "unavailable");
    });
  });
});
