import { clearIDB, createAndLoginUser } from "../support/constants";
import { clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics } from "../support/assistant";
import { noWebGpuReason } from "../../src/features/ai/utils/engine-support";

describe("Assistant: unsupported-device messages per platform", () => {
  it("explains a missing WebGPU in words that fit each platform", () => {
    expect(noWebGpuReason("web")).to.contain("browser");
    expect(noWebGpuReason("desktop")).to.contain("web view").and.to.contain("Chrome");
    expect(noWebGpuReason("android")).to.contain("phone").and.to.contain("Android");
    expect(noWebGpuReason("ios")).to.contain("iOS");
    for (const p of ["web", "desktop", "android", "ios"] as const) {
      expect(noWebGpuReason(p)).to.contain("WebGPU");
    }
  });
});

describe("Assistant: model lifecycle", () => {
  const testUser = { email: "assistant-platform@example.com", name: "Platform Tester", pin: "123456" };

  beforeEach(() => {
    const denied = { statusCode: 403, body: { error: { message: "PERMISSION_DENIED", status: "PERMISSION_DENIED" } } };
    cy.intercept("GET", "https://firestore.googleapis.com/**", denied);
    cy.intercept("POST", "https://firestore.googleapis.com/**", denied);
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("unloads the model when the person leaves the assistant", () => {
    clearAnalytics(testUser.email);
    visitAssistant();
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
    cy.get('[data-cy="assistant-input"]').type("Why is my spending changing?{enter}");
    cy.window().its("__loadedModel").should("be.a", "string");
    cy.window().then((win) => {
      expect((win as unknown as Record<string, unknown>).__unloadCalls).to.equal(undefined);
    });
    cy.get('a[href="/"]').first().click();
    cy.location("pathname").should("eq", "/");
    cy.window().its("__unloadCalls").should("equal", 1);
  });
});
