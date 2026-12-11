import { clearIDB, createAndLoginUser } from "../support/constants";

const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";

describe("Assistant engine foundation", () => {
  const testUser = { email: "assistant-test@example.com", name: "Assistant Tester", pin: "123456" };

  function blockFirestore() {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
  }

  /** Installs a fake LLMEngine before the app loads: reports progress, then streams "Hello there". */
  function visitWithFakeEngine() {
    cy.visit("/assistant", {
      onBeforeLoad(win) {
        (win as unknown as Record<string, unknown>)[TEST_ENGINE_KEY] = () => {
          let aborted = false;
          return {
            kind: "webllm",
            async load(_id: string, onProgress?: (p: { progress: number; text: string }) => void) {
              onProgress?.({ progress: 0.5, text: "Fetching model" });
              await new Promise((r) => setTimeout(r, 50));
            },
            async *chat() {
              aborted = false;
              for (const part of ["Hello", " ", "there"]) {
                await new Promise((r) => setTimeout(r, 400));
                if (aborted) return;
                yield part;
              }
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
});
