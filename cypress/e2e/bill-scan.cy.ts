// Reading a bill photo into a draft: the helpers, the chat flow with a stand-in reader, and one run of
// the real on-device engine on a bill drawn in the browser.
import { typedDb } from "../../src/db/dexie";
import { findDuplicate } from "../../src/features/ai/utils/bill-parser";
import { enhanceForOcr, fitWithin, OCR_MAX_EDGE } from "../../src/features/ai/utils/ocr";
import { assistantReplies, visitAssistant } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";
import type { FakeCameraMode, FakeOcrWindow } from "../support/scan";

describe("Bill scan: helpers", () => {
  it("shrinks big photos to the working size and never enlarges small ones", () => {
    expect(fitWithin(4000, 3000)).to.deep.equal({ width: OCR_MAX_EDGE, height: 1200 });
    expect(fitWithin(3000, 4000)).to.deep.equal({ width: 1200, height: OCR_MAX_EDGE });
    expect(fitWithin(800, 600)).to.deep.equal({ width: 800, height: 600 });
    expect(fitWithin(0, 0)).to.deep.equal({ width: 1, height: 1 });
  });

  it("stretches a dim, low-contrast photo to full black and white", () => {
    // Half the pixels dark gray (100), half light gray (140): ink and paper in dim light.
    const px = new Uint8ClampedArray(4 * 200);
    for (let i = 0; i < 200; i++) {
      const v = i < 100 ? 100 : 140;
      px.set([v, v, v, 255], i * 4);
    }
    enhanceForOcr(px);
    expect(px[0], "ink").to.be.lessThan(10);
    expect(px[199 * 4], "paper").to.be.greaterThan(245);
    expect(px[3], "alpha untouched").to.equal(255);
  });

  it("only grays out a picture that has no range, rather than inventing contrast", () => {
    const px = new Uint8ClampedArray(4 * 50);
    for (let i = 0; i < 50; i++) px.set([128, 128, 128, 255], i * 4);
    enhanceForOcr(px);
    expect(Array.from(px.slice(0, 4))).to.deep.equal([128, 128, 128, 255]);
  });

  const row = { date: "2026-12-12", amount: 450, type: "expense" as const, category: "Food & Dining", merchant: "Sharma Stores" };
  it("spots a saved transaction that looks like the bill", () => {
    const draft = { amount: 450, date: "2026-12-12", counterParty: "SHARMA STORES", type: "expense" as const };
    expect(findDuplicate(draft, [row])).to.equal(row);
    expect(findDuplicate({ ...draft, date: "2026-12-13" }, [row]), "a day apart").to.equal(row);
    expect(findDuplicate({ ...draft, counterParty: undefined }, [row]), "no merchant read").to.equal(row);
  });

  it("does not flag a different amount, date, merchant or kind", () => {
    const draft = { amount: 450, date: "2026-12-12", counterParty: "Sharma Stores", type: "expense" as const };
    expect(findDuplicate({ ...draft, amount: 451 }, [row])).to.equal(null);
    expect(findDuplicate({ ...draft, date: "2026-12-15" }, [row])).to.equal(null);
    expect(findDuplicate({ ...draft, counterParty: "Reliance Fresh" }, [row])).to.equal(null);
    expect(findDuplicate({ ...draft, type: "income" }, [row])).to.equal(null);
    expect(findDuplicate(draft, [])).to.equal(null);
  });
});

const BILL = `SWIGGY RESTAURANT
GSTIN 29ABCDE1234F1Z5
Bill Date: 12/12/2026
Paneer Tikka 2 x 180.00 360.00
Butter Naan 4 x 40.00 160.00
Sub Total 520.00
CGST 2.5% 13.00
SGST 2.5% 13.00
Grand Total 546.00
Cash 600.00
Change 54.00`;

describe("Bill scan: in the chat", () => {
  const testUser = { email: "bill-scan@example.com", name: "Bill Scan", pin: "123456" };
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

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

  /** Opens the assistant with a stand-in reader, scans with the camera and uses the photo. */
  const scan = (ocr: { text: string; delayMs?: number; fail?: boolean }, camera: FakeCameraMode = "good") => {
    visitAssistant("", { camera, scanTipsSeen: true, ocr });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).click();
    // The camera has to have shown a frame and been judged once, so the photo carries its measurements.
    cy.get('[data-cy="scan-hint"]', { timeout: 20000 }).should("not.contain.text", "Aim at the bill");
    cy.get('[data-cy="scan-auto"]').click(); // turns auto-capture off so the shutter is ours
    cy.get('[data-cy="scan-shutter"]', { timeout: 12000 }).should("not.be.disabled").click();
    cy.get('[data-cy="scan-use"]', { timeout: 15000 }).click();
  };
  const card = () => cy.get('[data-cy="draft-card"]', { timeout: 10000 });
  const reader = () => cy.window().then((w) => w as FakeOcrWindow);

  // The first fake camera of a spec run produces no frames for a long time in Cypress's browser (every
  // later one is instant, and the scanner itself behaves). This opens one so the real tests don't pay for it.
  it("warms up the fake camera", { retries: 2 }, () => {
    visitAssistant("", { camera: "good", scanTipsSeen: true, ocr: { text: BILL } });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).click();
    cy.get('[data-cy="scan-hint"]', { timeout: 20000 }).should("not.contain.text", "Aim at the bill");
  });

  it("offers the other amounts found, and uses the one tapped", () => {
    scan({ text: BILL });
    card().find('[data-cy="scan-amount-chip"]').should("have.length.greaterThan", 1);
    cy.get('[data-cy="draft-amount"]').should("have.value", "546");
    // Another candidate (not the one in use) can be tapped to replace the amount.
    card().find('[data-cy="scan-amount-chip"]').not(':contains("546")').first().click();
    cy.get('[data-cy="draft-amount"]').should("not.have.value", "546");
  });

  it("turns a bill photo into a draft, and saves nothing until it is confirmed", () => {
    scan({ text: BILL });
    card().should("exist");
    cy.get('[data-cy="draft-amount"]').should("have.value", "546");
    cy.get('[data-cy="draft-date"]').should("have.value", "2026-12-12");
    cy.get('[data-cy="draft-party"]').invoke("val").should("match", /swiggy/i);
    cy.get('[data-cy="draft-category"]').should("contain.text", "Food & Dining");
    assistantReplies().last().should("have.attr", "data-cy-source", "scan");
    assistantReplies().last().should("contain.text", "photo isn't saved");
    reader().its("__ocrCalls").should("equal", 1);
    cy.wrap(null).then(async () => expect(await typedDb.transactions.count()).to.equal(0));

    cy.get('[data-cy="draft-confirm"]').click();
    cy.contains("Transaction added").should("exist");
    cy.get('[data-cy="draft-result"]').should("have.attr", "data-cy-status", "saved");
    cy.wrap(null).then(async () => {
      const saved = await typedDb.transactions.toArray();
      expect(saved).to.have.length(1);
      expect(saved[0]).to.include({ amount: 546, type: "expense", category: "Food & Dining", source: "manual" });
      expect(saved[0].transactionDate.slice(0, 10)).to.equal("2026-12-12");
    });
  });

  it("asks the person to check the total when the bill does not say which amount it is", () => {
    scan({ text: "Corner Shop\n12/12/2026\nTea 20.00\nSnacks 35.00" });
    card().should("exist");
    cy.get('[data-cy="scan-check-total"]').should("contain.text", "Check the total");
    assistantReplies().last().should("contain.text", "not sure about the total");
  });

  it("says so, and why the photo may be at fault, when no total can be found", () => {
    scan({ text: "SHARMA\nthank you visit again" }, "dark");
    assistantReplies().last().should("contain.text", "couldn't find a total");
    assistantReplies().last().should("contain.text", "photo looked off");
    cy.get('[data-cy="draft-card"]').should("not.exist");
  });

  it("warns when the same bill has already been saved", () => {
    cy.wrap(null).then(async () => {
      const now = Date.now();
      await typedDb.transactions.add({
        id: "dup-1",
        userEmail: testUser.email,
        type: "expense",
        amount: 546,
        category: "Food & Dining",
        transactionDate: new Date("2026-12-12").toISOString(),
        counterParty: "Swiggy",
        source: "manual",
        context: "personal",
        createdAt: now,
        updatedAt: now,
        syncStatus: "pending",
        deleted: false,
        syncVersion: 1,
      } as never);
    });
    scan({ text: BILL });
    card().should("exist");
    cy.get('[data-cy="scan-duplicate"]').should("contain.text", "saved this already");
    cy.get('[data-cy="draft-confirm"]').should("not.be.disabled"); // a warning, never a block
  });

  it("can be stopped while it reads, and nothing is saved", () => {
    scan({ text: BILL, delayMs: 8000 });
    cy.get('[data-cy="scan-stop"]', { timeout: 10000 }).click();
    assistantReplies().last().should("contain.text", "Stopped reading the bill");
    cy.get('[data-cy="draft-card"]').should("not.exist");
    cy.wrap(null).then(async () => expect(await typedDb.transactions.count()).to.equal(0));
    // The chat works again straight away.
    cy.get('[data-cy="assistant-input"]').should("not.be.disabled");
  });

  it("reports a failed read and lets the person carry on", () => {
    scan({ text: "", fail: true });
    assistantReplies().last().should("contain.text", "couldn't read that photo");
    cy.get('[data-cy="assistant-scan"]').should("not.be.disabled");
  });

  it("works from a photo picked from the gallery too", () => {
    visitAssistant("", { camera: "deny", scanTipsSeen: true, ocr: { text: BILL } });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).click();
    cy.get('[data-cy="scan-gallery-input"]').selectFile(
      { contents: Cypress.Buffer.from(PNG, "base64"), fileName: "bill.png", mimeType: "image/png" },
      { force: true },
    );
    cy.get('[data-cy="scan-use"]', { timeout: 15000 }).click();
    card().should("exist");
    reader().its("__ocrImageBytes").should("be.greaterThan", 0);
  });
});

describe("Bill scan: the real on-device reader", () => {
  const testUser = { email: "bill-scan-real@example.com", name: "Bill Scan Real", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("reads a bill drawn on a canvas, with its own worker and files, and finds the total", () => {
    visitAssistant("", { camera: "deny", scanTipsSeen: true });
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).click();
    cy.get('[data-cy="scan-gallery-input"]').should("exist");
    cy.window().then(async (win) => {
      const canvas = win.document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 700;
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 900, 700);
      ctx.fillStyle = "#111";
      ctx.font = "bold 44px monospace";
      const lines = ["CITY PHARMACY", "Bill Date: 12/12/2026", "Paracetamol       60.00", "Cough Syrup      120.00", "Sub Total        180.00", "Grand Total      180.00"];
      lines.forEach((l, i) => ctx.fillText(l, 40, 80 + i * 100));
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b as Blob), "image/png"));
      const bytes = Cypress.Buffer.from(await blob.arrayBuffer());
      cy.get('[data-cy="scan-gallery-input"]').selectFile({ contents: bytes, fileName: "bill.png", mimeType: "image/png" }, { force: true });
    });
    cy.get('[data-cy="scan-use"]', { timeout: 15000 }).click();
    cy.get('[data-cy="draft-card"]', { timeout: 90000 }).should("exist");
    cy.get('[data-cy="draft-amount"]').should("have.value", "180");
    cy.get('[data-cy="draft-date"]').should("have.value", "2026-12-12");
  });
});
