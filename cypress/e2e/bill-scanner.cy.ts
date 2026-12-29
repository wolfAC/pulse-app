import { clearIDB, createAndLoginUser } from "../support/constants";
import { visitAssistant } from "../support/assistant";
import type { FakeCameraMode, FakeCameraWindow } from "../support/scan";

// A 1x1 PNG, enough for the file-picker fallbacks.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("Bill scanner: guided capture", () => {
  const testUser = { email: "scanner@example.com", name: "Scanner Tester", pin: "123456" };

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

  function open(camera: FakeCameraMode = "good", scanTipsSeen = true) {
    visitAssistant("", { camera, scanTipsSeen, ocr: { text: "SHARMA STORES\nTOTAL 450.00" } });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).click();
  }
  /** The fake camera's frames reach the app a second or two after a change, so waits are generous. */
  const frame = () => cy.get('[data-cy="scan-frame"]', { timeout: 12000 });
  const step = (options?: Partial<Cypress.Timeoutable>) => cy.get('[data-cy="bill-scanner"]', options);

  it("scans prescriptions on Health, bills on Finance, and nothing on Performance", () => {
    visitAssistant("?domain=health", { camera: "good" });
    cy.get('[data-cy="assistant-input"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-scan"]').should("have.attr", "data-cy-kind", "prescription");
    visitAssistant("?domain=performance", { camera: "good" });
    cy.get('[data-cy="assistant-input"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-scan"]').should("not.exist");
    visitAssistant("?domain=finance", { camera: "good" });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).should("be.visible").and("have.attr", "data-cy-kind", "bill");
  });

  it("shows the tips the first time, then goes straight to the camera", () => {
    open("good", false);
    step().should("have.attr", "data-cy-step", "tips");
    cy.get('[data-cy="scan-tip"]').should("have.length.greaterThan", 5);
    cy.contains("Lay the bill flat").should("be.visible");
    cy.contains("not uploaded or saved").scrollIntoView().should("be.visible");
    cy.get('[data-cy="scan-tips-done"]').click();
    step().should("have.attr", "data-cy-step", "camera");
    cy.get('[data-cy="scan-video"]').should("exist");
    cy.get('[data-cy="scan-close"]').click();
    step().should("not.exist");

    // The second time the tips are skipped, but stay one tap away.
    cy.get('[data-cy="assistant-scan"]').click();
    step().should("have.attr", "data-cy-step", "camera");
    cy.get('[data-cy="scan-help"]').click();
    step().should("have.attr", "data-cy-step", "tips");
  });

  // One scanner per scenario: what the camera sees decides the hint. (Changing the picture while the
  // scanner is open is covered by frame-quality.cy.ts; the test browser delivers such changes late.)
  const problems: [FakeCameraMode, string, string][] = [
    ["dark", "too_dark", "More light"],
    ["glare", "glare", "glare"],
    ["blurry", "blurry", "focus"],
  ];
  for (const [mode, hint, words] of problems) {
    it(`guides the person when the picture is ${mode}`, () => {
      open(mode);
      frame().should("have.attr", "data-hint", hint);
      cy.get('[data-cy="scan-hint"]').should("contain.text", words);
      cy.get('[data-cy="scan-frame"]').should("not.have.class", "border-emerald-400");
      cy.get('[data-cy="scan-shutter"]').should("not.be.disabled");
    });
  }

  it("takes the photo by itself once the frame stays good", () => {
    open("good");
    step({ timeout: 20000 }).should("have.attr", "data-cy-step", "review");
    cy.get('[data-cy="scan-preview"]').should("be.visible");
    cy.window().its("__cameraStops").should("be.gte", 1); // the camera is released while reviewing
  });

  it("does not take a photo by itself while the frame is poor, but the shutter still works", () => {
    open("dark");
    frame().should("have.attr", "data-hint", "too_dark");
    cy.wait(1500);
    step().should("have.attr", "data-cy-step", "camera");
    cy.get('[data-cy="scan-shutter"]').click();
    step().should("have.attr", "data-cy-step", "review");
  });

  it("reviews the photo: retake goes back to the camera, use photo finishes", () => {
    open("good");
    cy.get('[data-cy="scan-auto"]').click();
    cy.get('[data-cy="scan-shutter"]').click();
    step().should("have.attr", "data-cy-step", "review");
    cy.window().then((win) => {
      cy.wrap((win as FakeCameraWindow).__cameraStarts).as("startsBefore");
    });
    cy.get('[data-cy="scan-retake"]').click();
    step().should("have.attr", "data-cy-step", "camera");
    cy.get('[data-cy="scan-video"]').should("exist");
    cy.get<number>("@startsBefore").then((before) => {
      cy.window().its("__cameraStarts").should("be.gt", before); // the camera is opened again
    });
    cy.get('[data-cy="scan-shutter"]').should("not.be.disabled").click();
    cy.get('[data-cy="scan-use"]').click();
    step().should("not.exist");
    // The photo goes to the reader and comes back as a draft to confirm.
    cy.get('[data-cy="draft-card"]', { timeout: 10000 }).should("exist");
  });

  it("releases the camera when the scanner is closed, by button or Escape", () => {
    open("good");
    cy.get('[data-cy="scan-frame"]').should("exist");
    cy.get('[data-cy="scan-close"]').click();
    step().should("not.exist");
    cy.window().its("__cameraStops").should("be.gte", 1);

    cy.window().then((win) => {
      (win as FakeCameraWindow).__cameraStops = 0;
    });
    cy.get('[data-cy="assistant-scan"]').click();
    cy.get('[data-cy="scan-frame"]').should("exist");
    cy.get("body").type("{esc}");
    step().should("not.exist");
    cy.window().its("__cameraStops").should("be.gte", 1);
  });

  it("explains a refused camera and still lets the person add a photo", () => {
    open("deny");
    cy.get('[data-cy="scan-no-camera"]').should("contain.text", "Camera access was not allowed");
    cy.get('[data-cy="scan-shutter"]').should("be.disabled");
    cy.get('[data-cy="scan-gallery-input"]').selectFile(
      { contents: Cypress.Buffer.from(PNG, "base64"), fileName: "bill.png", mimeType: "image/png" },
      { force: true },
    );
    step().should("have.attr", "data-cy-step", "review");
    cy.get('[data-cy="scan-preview"]').should("be.visible");
  });

  it("falls back the same way when there is no camera, including the phone camera option", () => {
    open("none");
    cy.get('[data-cy="scan-no-camera"]').should("contain.text", "No camera was found");
    cy.get('[data-cy="scan-system-camera-input"]').should("have.attr", "capture", "environment");
    cy.get('[data-cy="scan-system-camera-input"]').selectFile(
      { contents: Cypress.Buffer.from(PNG, "base64"), fileName: "photo.png", mimeType: "image/png" },
      { force: true },
    );
    step().should("have.attr", "data-cy-step", "review");
  });
});
