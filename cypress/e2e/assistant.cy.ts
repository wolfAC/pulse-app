import { clearIDB, createAndLoginUser } from "../support/constants";

const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";

describe("Assistant engine foundation", () => {
  const testUser = { email: "assistant-test@example.com", name: "Assistant Tester", pin: "123456" };

  function blockFirestore() {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
  }

  /** Writes into the device prefs store (idb-keyval "pulse-prefs"), like the app does. */
  function patchPrefs(patch: Record<string, unknown>) {
    cy.window().then((win) => {
      return new Cypress.Promise<void>((resolve) => {
        const req = win.indexedDB.open("keyval-store");
        req.onupgradeneeded = () => req.result.createObjectStore("keyval");
        req.onsuccess = () => {
          const db = req.result;
          const store = db.transaction("keyval", "readwrite").objectStore("keyval");
          const get = store.get("pulse-prefs");
          get.onsuccess = () => {
            store.put({ ...(get.result || {}), ...patch }, "pulse-prefs");
            store.transaction.oncomplete = () => {
              db.close();
              resolve();
            };
          };
        };
        req.onerror = () => resolve();
      });
    });
  }

  /**
   * Installs a fake LLMEngine before the app loads: reports progress, then streams "Hello there".
   * It reports 100 prompt tokens/s and 20 generated tokens/s, and records the model it loaded
   * on `window.__loadedModel`. `loadError` makes load() fail.
   */
  function visitWithFakeEngine(options: { loadError?: string } = {}) {
    cy.visit("/assistant", {
      onBeforeLoad(win) {
        (win as unknown as Record<string, unknown>)[TEST_ENGINE_KEY] = () => {
          let aborted = false;
          return {
            kind: "webllm",
            async load(id: string, onProgress?: (p: { progress: number; text: string }) => void) {
              onProgress?.({ progress: 0.5, text: "Fetching model" });
              await new Promise((r) => setTimeout(r, 50));
              if (options.loadError) throw new Error(options.loadError);
              (win as unknown as Record<string, unknown>).__loadedModel = id;
            },
            async *chat(
              _messages: unknown,
              chatOptions?: { onStats?: (s: { promptTokensPerSec: number; generationTokensPerSec: number }) => void },
            ) {
              aborted = false;
              for (const part of ["Hello", " ", "there"]) {
                await new Promise((r) => setTimeout(r, 400));
                if (aborted) return;
                yield part;
              }
              chatOptions?.onStats?.({ promptTokensPerSec: 100, generationTokensPerSec: 20 });
            },
            abort() {
              aborted = true;
            },
            async unload() {},
          };
        };
      },
    });
  }

  beforeEach(() => {
    blockFirestore();
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("loads the model and streams a reply", () => {
    visitWithFakeEngine();
    cy.get('[data-cy="assistant-load"]').click();
    cy.get('[data-cy="assistant-input"]', { timeout: 10000 }).type("hi");
    cy.get('[data-cy="assistant-send"]').click();
    cy.get('[data-cy="assistant-reply"]').should("contain.text", "Hello there");
  });

  it("stops generation when Stop is pressed", () => {
    visitWithFakeEngine();
    cy.get('[data-cy="assistant-load"]').click();
    cy.get('[data-cy="assistant-input"]', { timeout: 10000 }).type("hi");
    cy.get('[data-cy="assistant-send"]').click();
    cy.get('[data-cy="assistant-stop"]').should("not.be.disabled").click();
    cy.get('[data-cy="assistant-send"]').should("not.be.disabled");
    cy.get('[data-cy="assistant-reply"]').should("not.contain.text", "Hello there");
  });

  it("shows a clear message when WebGPU is unavailable", () => {
    cy.visit("/assistant", {
      onBeforeLoad(win) {
        Object.defineProperty(win.navigator, "gpu", { value: undefined, configurable: true });
      },
    });
    cy.get('[data-cy="assistant-unsupported"]', { timeout: 10000 }).should("contain.text", "WebGPU");
    cy.get('[data-cy="assistant-load"]').should("not.exist");
  });

  describe("device-based model suggestion", () => {
    const FIFTEEN_B = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
    const THREE_B = "Qwen2.5-3B-Instruct-q4f16_1-MLC";

    it("recommends a model before any check and loads the recommended one", () => {
      visitWithFakeEngine();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 })
        .should("have.attr", "data-cy-label", "recommended")
        .and("be.checked");
      cy.get('[data-cy="assistant-load"]').click();
      cy.get('[data-cy="assistant-input"]', { timeout: 10000 }).should("exist");
      cy.window().its("__loadedModel").should("eq", FIFTEEN_B);
    });

    it("measures the device and shows time estimates and updated labels", () => {
      visitWithFakeEngine();
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      // 0.5B measured at 20 tokens/s: recommended and timed; 1.5B projects to 6.7 (slow); 3B to 3.3.
      cy.get(`[data-cy="model-option"][data-cy-label="recommended"]`, { timeout: 10000 }).should(
        "have.length",
        1,
      );
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should(
        "have.attr",
        "data-cy-label",
        "works_slow",
      );
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).should(
        "have.attr",
        "data-cy-label",
        "not_recommended",
      );
      cy.get('[data-cy="model-estimate"]').should("have.length", 3);
      cy.get('[data-cy="model-estimate"]').first().should("contain.text", "First words in");
      cy.get('[data-cy="check-device"]').should("contain.text", "Check again");

      // The speed check is saved, so it survives a reload.
      visitWithFakeEngine();
      cy.get('[data-cy="model-estimate"]', { timeout: 10000 }).should("have.length", 3);
    });

    it("warns when the user overrides the recommendation", () => {
      visitWithFakeEngine();
      cy.get('[data-cy="check-device"]', { timeout: 10000 }).click();
      cy.get('[data-cy="model-estimate"]', { timeout: 10000 }).should("have.length", 3);
      cy.get('[data-cy="model-override-warning"]').should("not.exist");
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).check();
      cy.get('[data-cy="model-override-warning"]').should("be.visible");
    });

    it("stops offering a model after a crash during its load, and anything larger", () => {
      // Simulate the app being killed while loading the 1.5B model.
      patchPrefs({ aiLoadingModelId: FIFTEEN_B });
      visitWithFakeEngine();
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`, { timeout: 10000 }).should(
        "have.attr",
        "data-cy-label",
        "unavailable",
      );
      cy.get(`[data-cy="model-option"][data-cy-model="${THREE_B}"]`).should(
        "have.attr",
        "data-cy-label",
        "unavailable",
      );
      cy.get('[data-cy="model-option"][data-cy-model="Qwen2.5-0.5B-Instruct-q4f16_1-MLC"]')
        .should("have.attr", "data-cy-label", "recommended")
        .and("be.checked");
    });

    it("records a load failure that points at the device, but not a network error", () => {
      visitWithFakeEngine({ loadError: "Network request failed" });
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Network");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should(
        "have.attr",
        "data-cy-label",
        "recommended",
      );

      visitWithFakeEngine({ loadError: "Out of memory: GPU device lost" });
      cy.get('[data-cy="assistant-load"]', { timeout: 10000 }).click();
      cy.get('[data-cy="assistant-error"]').should("contain.text", "Out of memory");
      cy.get(`[data-cy="model-option"][data-cy-model="${FIFTEEN_B}"]`).should(
        "have.attr",
        "data-cy-label",
        "unavailable",
      );
    });
  });
});
