import { clearIDB, createAndLoginUser } from "../support/constants";
import {
  assistantReplies,
  clearAnalytics,
  financeAnalyticsEmptyCurrentMonth,
  patchPrefs,
  seedFinanceAnalytics,
  visitAssistant,
  visitModelSettings,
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
    cy.wait(3000);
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
      cy.get('[data-cy="chat-source"]').should("contain.text", "From your");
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

    it("counts the transactions itself when the saved summary is still empty", () => {
      clearAnalytics(testUser.email);
      visitAssistant("");
      cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
      waitForAnalytics(testUser.email);
      // Written past Dexie, so nothing tells the app that its summary is old.
      cy.window().then(
        (win) =>
          new Cypress.Promise<void>((resolve, reject) => {
            const open = win.indexedDB.open("PulseFinanceDB");
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const tx = open.result.transaction("transactions", "readwrite");
              const now = new Date();
              const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10, 12);
              const day = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, "0")}-10`;
              [["income", 50000, "Salary"], ["expense", 12345, "Shopping"]].forEach(([type, amount, category], i) =>
                tx.objectStore("transactions").put({
                  id: `raw-${i}`, userEmail: testUser.email, type, amount, category, note: "", tags: [], account: "",
                  transactionDate: day, createdAt: lastMonth.getTime(), updatedAt: lastMonth.getTime(), deleted: false,
                }),
              );
              tx.oncomplete = () => {
                open.result.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            };
          }),
      );
      cy.get('[data-cy="assistant-input"]').type("how much i spent in previous month{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
      assistantReplies().last().should("contain.text", "12,345");
    });

    it("answers about last month when this month has no transactions yet", () => {
      clearAnalytics(testUser.email);
      visitAssistant("");
      cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
      waitForAnalytics(testUser.email);
      seedFinanceAnalytics(testUser.email, financeAnalyticsEmptyCurrentMonth);
      cy.wait(3000); // the app works the numbers out again after a pause
      cy.get('[data-cy="assistant-input"]').type("how much i spent in previous month{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
      assistantReplies().last().should("contain.text", "66,000").and("contain.text", "November 2026");
      assistantReplies().last().should("not.contain.text", "don't have any finance numbers");
      cy.get('[data-cy="assistant-input"]').type("how much did I spend this month?{enter}");
      assistantReplies().last().should("contain.text", "no transactions this month yet");
    });

    it("loads the model chosen in Settings for an open question, then answers it", () => {
      openWithData("", { engine: { replies: ["Food is your biggest category."] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("contain.text", "Food is your biggest category.");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
      cy.get('[data-cy="chat-source"]').invoke("text").should("match", /^On-device AI, your (finance data|data, \w+ \d{4} till now)$/);
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
      // There is no setup step on this page any more.
      cy.get('[data-cy="assistant-load-card"]').should("not.exist");
    });

    it("sends the currency chosen in Settings to the model", () => {
      patchPrefs({ currency: "USD" });
      openWithData("", { engine: { replies: ["Food is your biggest category."] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
      cy.window().then((win) => {
        const messages = (win as unknown as { __lastMessages: { role: string; content: string }[] }).__lastMessages;
        expect(messages[0].content).to.contain("Currency: USD ($)");
      });
    });

    it("says no model is selected, and links to Settings, when an open question needs one", () => {
      openWithData("", { model: null, engine: { replies: ["should not be used"] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "no_model");
      assistantReplies().last().should("contain.text", "No model is selected");
      cy.get('[data-cy="open-model-settings"]').should("have.attr", "href", "/settings/assistant?tab=model");
      cy.window().should((win) => expect((win as unknown as Record<string, unknown>).__loadedModel).to.equal(undefined));
      // Questions that need no model still work.
      cy.get('[data-cy="assistant-input"]').type("What is my savings rate?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
    });

    it("answers a greeting in code, with no data and no model chosen", () => {
      visitAssistant("", { model: null });
      cy.get('[data-cy="assistant-input"]', { timeout: 15000 }).type("hello{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "help");
      assistantReplies().last().should("contain.text", "I can answer questions about your finance");
      assistantReplies().last().should("not.contain.text", "transactions");
      cy.get('[data-cy="assistant-input"]').type("what can you do?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "help");
      cy.get('[data-cy="assistant-input"]').type("thanks{enter}");
      assistantReplies().last().should("contain.text", "You're welcome");
      cy.get('[data-cy="open-model-settings"]').should("not.exist");
    });

    it("shows the load error with a retry and a Settings link when the chosen model cannot load", () => {
      openWithData("", { engine: { loadError: "Out of memory: GPU device lost" } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      cy.get('[data-cy="assistant-error"]', { timeout: 10000 }).should("contain.text", "Out of memory");
      cy.get('[data-cy="assistant-retry"]').should("exist");
      cy.get('[data-cy="open-model-settings"]').should("have.attr", "href", "/settings/assistant?tab=model");
      cy.get('[data-cy="assistant-cancel-waiting"]').click();
      cy.get('[data-cy="assistant-cancel-waiting"]').should("not.exist");
    });

    it("still answers a question asked while a dashboard summary is being written", () => {
      openWithData("", {
        engine: {
          replies: [
            "First answer here.",
            "summary one two three four five six seven eight nine ten eleven twelve",
            "Second answer here.",
          ],
          tokenDelayMs: 300,
        },
      });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("contain.text", "First answer here.");
      // The background summary has started (call 2), but the page must not look busy.
      cy.window().its("__chatCalls", { timeout: 10000 }).should("eq", 2);
      cy.get('[data-cy="assistant-send"]').should("exist");
      cy.get('[data-cy="assistant-stop"]').should("not.exist");
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing again?{enter}");
      assistantReplies().last().should("contain.text", "Second answer here.");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
    });

    it("stops generation when Stop is pressed", () => {
      openWithData("", { engine: { replies: ["one two three four five six seven eight"], tokenDelayMs: 500 } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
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
      assistantReplies().last().should("contain.text", "18,000");
      assistantReplies().last().should("have.attr", "data-cy-source", "model");
      // Two calls for the question (first answer rejected, retry accepted). The dashboard summary
      // writer may add a later call once the model is ready, so this is a lower bound.
      cy.window().its("__chatCalls").should("be.gte", 2);
    });

    it("shows the data itself when the retry is not verifiable either", () => {
      openWithData("", { engine: { replies: ["You spent 99,999 in total."] } });
      cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
      assistantReplies().last().should("have.attr", "data-cy-source", "fallback");
      assistantReplies().last().should("contain.text", "Spending in").and("contain.text", "62,000").and("not.contain.text", "99,999");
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

  describe("device-based model suggestion (Settings)", () => {
    function openSetup(options: Parameters<typeof visitModelSettings>[0] = {}) {
      visitModelSettings(options);
      // Options appear once the device signals are read; the check button needs them.
      cy.get('[data-cy="model-option"]', { timeout: 15000 }).should("have.length", 3);
    }

    it("recommends a model, saves the choice, and downloads it", () => {
      openSetup();
      cy.get('[data-cy="assistant-no-model-hint"]').should("exist");
      // One action at a time: the device check comes first, so there is no download button yet.
      cy.get('[data-cy="check-device"]').scrollIntoView().should("be.visible");
      cy.get('[data-cy="assistant-load"]').should("not.exist");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 })
        .should("have.attr", "data-cy-label", "recommended")
        .and("not.be.checked")
        .check();
      // Not on the device yet: the choice is saved, then the person is asked to download it.
      cy.get('[data-cy="model-download-confirm"]', { timeout: 10000 }).should("be.visible").and("contain.text", "downloads once");
      cy.get('[data-cy="model-download-confirm-button"]').click();
      cy.contains("Model downloaded", { timeout: 10000 }).should("exist");
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
      // Downloaded: no check or download button, only the delete option.
      cy.get('[data-cy="model-status"][data-cy-downloaded="true"]').should("have.length", 1).and("contain.text", "Downloaded");
      cy.get('[data-cy="assistant-delete-model"]').should("be.visible");
      cy.get('[data-cy="check-device"]').should("not.exist");
      cy.get('[data-cy="assistant-load"]').should("not.exist");
      // The choice survives a reload.
      visitModelSettings({ model: FIFTEEN_B });
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 15000 }).should("be.checked");
    });

    it("keeps the choice but downloads nothing when the download prompt is dismissed", () => {
      openSetup();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 }).check();
      cy.get('[data-cy="model-download-cancel"]').click();
      cy.get('[data-cy="model-download-confirm"]').should("not.exist");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("be.checked");
      cy.window().its("__loadedModel").should("not.exist");
    });

    it("shows one button at a time, with no explanation under it and no 'About' before the size", () => {
      cy.viewport(390, 844);
      openSetup();
      cy.get('[data-cy="check-device"]').scrollIntoView().should("be.visible");
      cy.get('[data-cy="assistant-load"]').should("not.exist");
      cy.get('[data-cy="assistant-delete-model"]').should("not.exist");
      // the button has nothing underneath but the real warnings
      cy.get('[data-cy="assistant-load-card"]').should("not.contain.text", "Downloads the smallest model");
      cy.get('[data-cy="assistant-load-card"]').should("not.contain.text", "Times are based on a speed check");
      // the size is shown once per model, without "About"
      cy.get('[data-cy="model-option"]').first().closest("label").should("contain.text", " MB").and("not.contain.text", "About");
    });

    it("keeps downloading when you open another screen, and does not mark the model as failed", () => {
      openSetup({ engine: { loadDelayMs: 4000 } });
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 }).check();
      cy.get('[data-cy="model-download-confirm-button"]').click();
      cy.get('[data-cy="assistant-progress"]').should("be.visible");
      // Leave Settings while it downloads (a client-side move, so the page and its worker stay alive).
      cy.get('a[href="/goals"]').first().click({ force: true });
      cy.location("pathname").should("eq", "/goals");
      cy.contains("Model downloaded", { timeout: 15000 }).should("exist");
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
      // Back in Settings the model is on the device, and was not recorded as a crash.
      cy.get('a[href="/settings"]').first().click({ force: true });
      cy.get('[data-cy="assistant-settings-menu"]', { timeout: 15000 }).click();
      cy.get('[data-cy="model-status"][data-cy-downloaded="true"]', { timeout: 15000 }).should("have.length", 1);
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("not.have.attr", "data-cy-label", "unavailable");
    });

    it("deletes the downloaded model after asking", () => {
      openSetup();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 }).check();
      cy.get('[data-cy="model-download-confirm-button"]').click();
      cy.get('[data-cy="assistant-delete-model"]', { timeout: 10000 }).click();
      cy.get('[data-cy="model-delete-cancel"]').click();
      // Let the closing dialog finish before opening it again.
      cy.get('[data-cy="model-delete-confirm"]').should("not.exist");
      cy.get('[data-slot="dialog-overlay"]').should("not.exist");
      cy.get('[data-cy="assistant-delete-model"]').scrollIntoView().should("be.visible").click();
      cy.get('[data-cy="model-delete-confirm-button"]').click();
      cy.contains("Model deleted", { timeout: 10000 }).should("exist");
      cy.get('[data-cy="model-status"][data-cy-downloaded="true"]').should("not.exist");
      // Back to the first step.
      cy.get('[data-cy="check-device"]').should("be.visible");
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
      // After the check the one button is Download.
      cy.get('[data-cy="check-device"]').should("not.exist");
      cy.get('[data-cy="assistant-load"]').should("be.visible");

      // The speed check is saved, so it survives a reload.
      openSetup();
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
      cy.get(`[data-cy="model-option"][data-cy-model="${HALF_B}"]`).should("have.attr", "data-cy-label", "recommended");
    });

    it("reports a network failure without blaming the device", () => {
      openSetup({ engine: { loadError: "Network request failed" }, model: FIFTEEN_B });
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Network");
      cy.contains("Download failed").should("exist");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("have.attr", "data-cy-label", "recommended");
    });

    it("records a load failure that points at the device", () => {
      openSetup({ engine: { loadError: "Out of memory: GPU device lost" }, model: FIFTEEN_B });
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Out of memory");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should("have.attr", "data-cy-label", "unavailable");
    });

    it("explains an unsupported device and hides the download", () => {
      visitModelSettings({ engine: false, noGpu: true });
      cy.get('[data-cy="assistant-unsupported"]', { timeout: 15000 }).should("contain.text", "WebGPU");
      cy.get('[data-cy="assistant-load"]').should("not.exist");
    });
  });
});
