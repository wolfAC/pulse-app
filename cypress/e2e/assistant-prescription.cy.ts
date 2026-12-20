// Scanning a printed prescription: reading the medicines out of the text (plain code), one editable card per
// medicine, nothing saved until each is confirmed, and a clear answer when it is handwriting or unreadable.
import { typedDb } from "../../src/db/dexie";
import { looksGarbled, parsePrescription } from "../../src/features/ai/utils/prescription-parser";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, waitForAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const CLINIC = `
CITY CARE CLINIC
Dr. A. Kumar MBBS, MD  Reg No: 45821
Name: Ramesh S   Age: 52   Date: 12/12/2026
Rx
1. Tab Metformin 500 mg  1-0-1  after food x 30 days
2. Cap. OMEPRAZOLE 20mg OD before breakfast x 14 days
3. Tab Paracetamol 650 mg SOS
4) TAB ATORVASTATIN 10 MG 0-0-1 for 3 months
Follow up after 2 weeks
Signature
`;

describe("Prescription: reading the medicines (pure)", () => {
  it("reads name, dose, unit and how often from a printed prescription, and keeps the rest in a note", () => {
    const read = parsePrescription(CLINIC);
    expect(read.garbled).to.equal(false);
    expect(read.medicines).to.deep.equal([
      { name: "Metformin", dose: "500", unit: "mg", frequency: "twice_daily", notes: "After food · For 30 days" },
      { name: "Omeprazole", dose: "20", unit: "mg", frequency: "daily", notes: "Before food · For 14 days" },
      { name: "Paracetamol", dose: "650", unit: "mg", frequency: "daily", notes: "Only when needed" },
      { name: "Atorvastatin", dose: "10", unit: "mg", frequency: "daily", notes: "For 3 months" },
    ]);
  });

  it("joins directions printed on the next line to their medicine", () => {
    const read = parsePrescription(`Rx\n1. TAB AMLODIPINE 5MG\n   1-0-0  after breakfast  x 30 days\n2. SYP COUGH RELIEF 100 ml\n   3 times a day after food for 5 days`);
    expect(read.medicines.map((m) => [m.name, m.dose, m.unit, m.frequency, m.notes])).to.deep.equal([
      ["Amlodipine", "5", "mg", "daily", "After food · For 30 days"],
      ["Cough Relief", "100", "ml", "daily", "3 times a day · After food · For 5 days"],
    ]);
  });

  it("handles three times a day, weekly, micrograms and combined doses", () => {
    const read = parsePrescription(`1. Tab Amoxicillin-Clavulanate 625 mg TDS after food\n2. Tab Alendronate 70 mg once a week\n3. Tab Levothyroxine 50 mcg empty stomach in the morning\n4. Tab Calcium D3 500/250 mg BD`);
    expect(read.medicines.map((m) => [m.name, m.dose, m.unit, m.frequency])).to.deep.equal([
      ["Amoxicillin-Clavulanate", "625", "mg", "daily"],
      ["Alendronate", "70", "mg", "weekly"],
      ["Levothyroxine", "50", "mcg", "daily"],
      ["Calcium D3", "500", "mg", "twice_daily"],
    ]);
    expect(read.medicines[0].notes).to.contain("3 times a day");
    expect(read.medicines[3].notes).to.contain("500/250 mg");
  });

  it("finds nothing in a bill or in handwriting-like text, and says which looks broken", () => {
    expect(parsePrescription("SUPER MART\nMilk 2 x 30.00\nBread 25.00\nTotal 85.00").medicines).to.deep.equal([]);
    const broken = parsePrescription("Rx\nTdl hrtmn Sml bg\npbrt qwrt zxkl\n1 Xx bd nmr sdf");
    expect(broken.medicines).to.deep.equal([]);
    expect(broken.garbled).to.equal(true);
    expect(looksGarbled(CLINIC)).to.equal(false);
  });

  it("does not repeat a medicine, and keeps notes within the card's limit", () => {
    const read = parsePrescription("1. Tab Metformin 500 mg BD\n2. Tab Metformin 500 mg BD");
    expect(read.medicines).to.have.length(1);
    expect(parsePrescription(CLINIC).medicines.every((m) => (m.notes ?? "").length <= 100)).to.equal(true);
  });
});

describe("Prescription: scanning in the assistant", () => {
  const testUser = { email: "rx@example.com", name: "Rx User", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const open = (text: string, options: { rxTipsSeen?: boolean } = {}) => {
    clearAnalytics(testUser.email);
    visitAssistant("?domain=health", { camera: "good", scanTipsSeen: true, rxTipsSeen: options.rxTipsSeen ?? true, ocr: { text } });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(800);
  };
  const scan = () => {
    cy.get('[data-cy="assistant-scan"]', { timeout: 15000 }).should("have.attr", "data-cy-kind", "prescription").click();
    cy.get('[data-cy="scan-hint"]', { timeout: 20000 }).should("not.contain.text", "Aim at the printed prescription");
    cy.get('[data-cy="scan-auto"]').click();
    cy.get('[data-cy="scan-shutter"]', { timeout: 12000 }).should("not.be.disabled").click();
    cy.get('[data-cy="scan-use"]', { timeout: 15000 }).click();
  };
  const medicines = () => cy.wrap(null).then(() => typedDb.healthMedicines.toArray());

  it("says printed only, in the tips and on the camera", () => {
    open(CLINIC, { rxTipsSeen: false });
    cy.get('[data-cy="assistant-scan"]').click();
    cy.get('[data-cy="bill-scanner"]').should("have.attr", "data-cy-kind", "prescription");
    cy.get('[data-cy="scan-tip"]').first().should("contain.text", "Printed prescriptions only").and("contain.text", "Handwriting");
    cy.get('[data-cy="scan-tips-done"]').click();
    cy.get('[data-cy="scan-printed-only"]').should("contain.text", "Handwriting can't be read");
  });

  it("makes one card per medicine, with the directions in Notes, and saves nothing until each is confirmed", () => {
    open(CLINIC);
    scan();
    cy.get('[data-cy="plan-card"]', { timeout: 15000 }).should("have.length", 4);
    assistantReplies().first().should("contain.text", "I found 4 medicines");
    cy.get('[data-cy="plan-card"]').first().within(() => {
      cy.get('[data-cy="plan-field-name"]').should("have.value", "Metformin");
      cy.get('[data-cy="plan-field-dose"]').should("have.value", "500");
      cy.get('[data-cy="plan-field-unit"]').should("have.value", "mg");
      cy.get('[data-cy="plan-field-frequency-twice_daily"]').should("have.attr", "aria-pressed", "true");
      cy.get('[data-cy="plan-field-notes"]').should("have.value", "After food · For 30 days");
    });
    medicines().should("have.length", 0);

    // A misread name is fixed on the card before saving; only the confirmed medicines are kept.
    cy.get('[data-cy="plan-card"]').first().find('[data-cy="plan-field-name"]').clear().type("Metformin XR");
    cy.get('[data-cy="plan-card"]').first().find('[data-cy="plan-confirm"]').click();
    cy.contains("Medicine added", { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-card"]').eq(0).find('[data-cy="plan-cancel"]').click(); // the second card is now first
    medicines().then((list) => {
      expect(list).to.have.length(1);
      expect(list[0]).to.include({ name: "Metformin XR", dose: "500", unit: "mg", frequency: "twice_daily", notes: "After food · For 30 days" });
    });
  });

  it("explains that handwriting can't be read when no medicine is found", () => {
    open("Tdl hrtmn Sml bg\npbrt qwrt zxkl\n1 Xx bd nmr sdf");
    scan();
    assistantReplies().last().should("contain.text", "printed prescriptions").and("contain.text", "handwriting");
    cy.get('[data-cy="plan-card"]').should("not.exist");
  });

  it("is offered on Health, not on Performance", () => {
    open(CLINIC);
    cy.get('[data-cy="assistant-scan"]').should("have.attr", "aria-label", "Scan a prescription");
    cy.get('[data-cy="assistant-tab-performance"]').click();
    cy.get('[data-cy="assistant-scan"]').should("not.exist");
  });
});
