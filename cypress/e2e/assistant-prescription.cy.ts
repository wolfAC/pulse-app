// Scanning a printed prescription: reading the medicines out of the text (plain code), one editable card per
// medicine, nothing saved until each is confirmed, and a clear answer when it is handwriting or unreadable.
import { typedDb } from "../../src/db/dexie";
import { invertGray, meanLuminance, rowsFromWords, scaleForOcr } from "../../src/features/ai/utils/ocr";
import { looksGarbled, parsePrescription, parsePrescriptionPasses } from "../../src/features/ai/utils/prescription-parser";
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

// The text the reader gives for four different printed layouts (written from sample prescriptions).
const TABLE_ROWS = `Chief complaints
Fever, Body ache, , ,
Diagnosis
Typhoid fever
Medicine Name   Duration   Dosages   Instructions
RABEKIND DSR 30MG+20MG   2 week(s)   1 - 0 - 0   Before food
(30MG+20MG )
DOLO   1 week(s)   1 - 0 - 1   After food
Paracetamol
ZIFI AZ   2 week(s)   1 - 0 - 1   After food
SUPRADYN   1   0 - 1 - 0   After food
month(s)
MACTOTAL   1 month(s)   2 spoons full in the night before sleep
Advice
Follow up after 15 days,`;

const PHONE_TABLE = `Complaints:
MTD ON RX
Diagnosis: BIPOLAR MOOD DISORDER
Medicine   Dose   Timing - Freq. - Duration   Qty
1 QTRIPIL SR 400 MG   0 — 0 — 1 (tab)   After Food - daily - 6 Months   180
Timing : 1tab - After Dinner
2 Sodium valproate 500 MG + Valproic Acid 145 MG
VALPARIN CHRONO 500MG TABLET   0 — 0 — 1 (tab)   After Food - daily - 6 Months   180
Timing : 1tab - After Dinner
3 Oxcarbazepine 300 MG
OLEPTAL DT 300MG TABLET   1 — 0 — 1 (tab)   After Food - daily - 6 Months   360
Timing : 1tab - After Breakfast, 1tab - After Dinner
4 Quetiapine 100 MG
QUTIPIN SR 100MG TABLET   0 — 0 — 1 (tab)   After Food - daily - 6 Months   180
Timing : 1tab - After Dinner
Next Visit: 6 months (24-Sep-2023 - Sunday)`;

const HOURLY_LIST = `Symptoms:
Cough has increased
Advised Investigations:
1. ? CXR
2. ? ADMISSION
Medicines:
1. Other Nebuliser As Advise :
With Budecip and Levolin
2. Other Temperature recording:
3. Tablet Ospamox 125 mg:
1 tablet - 8 hourly (O--O--O) X 3 Days
4. Syrup LCF Kid:
3/4 tsp - 8 hourly (O--O--O) X 5 Days
5. Drop Solvin Cold AF:
1 ml - 8 hourly (O--O--O) X 5 Days
6. Drop Omnacortil Drops:
0.5 ml - 8 hourly (O--O--O) X 3 Days
Then Once a day X 2 Days
7. Nasal Drops Xylona S:
As required
8. Tablet P 125 DT (125 mg):
1 tablet - X SoS
Follow up: 21 Dec 2022, Wednesday`;

const SPLIT_ROWS = `Drug Name   Strength   Frequency   Instructions
1. Tablet Pan D   40 mg   1 - 0 - 0   3 day(s)
3 tablets   Before Food
Morning Afternoon Night
2. Tablet Enzoflam   1 - 1 - 1   3 day(s)
9 tablets   After Food
Morning Afternoon Night
3. Capsule Novamox   500 mg   1 - 1 - 1   3 day(s)
(500mg)   After Food
9 capsules
Thank You Sir / Mam,
Do Visit again for Followups after every 6 Months`;

// The same page when the reader returns a column at a time: names first, schedules far below.
const SPLIT_COLUMNS = `Drug Name
Strength
Frequency
Instructions
1. Tablet Pan D
3 tablets
2. Tablet Enzoflam
9 tablets
3. Capsule Novamox
(500mg)
9 capsules
40 mg
500 mg
1 - 0 - 0
1 - 1 - 1
1 - 1 - 1
Morning Afternoon Night
3 day(s)
Before Food`;

describe("Prescription: table, phone-screenshot and hourly layouts (pure)", () => {
  it("reads every row of a table that has no numbering and no doses", () => {
    const read = parsePrescription(TABLE_ROWS);
    expect(read.medicines.map((m) => m.name)).to.deep.equal(["Rabekind Dsr", "Dolo", "Zifi Az", "Supradyn", "Mactotal"]);
    expect(read.medicines[0]).to.deep.equal({ name: "Rabekind Dsr", dose: "30", unit: "mg", frequency: "daily", notes: "30 mg + 20 mg · Before food · For 2 weeks" });
    expect(read.medicines[1].frequency).to.equal("twice_daily");
    expect(read.medicines[1].notes).to.equal("After food · For 1 week · Generic: Paracetamol");
    expect(read.medicines[4].notes).to.equal("For 1 month");
  });

  it("reads a phone screenshot with a generic line above each brand, and does not make a medicine of the next visit", () => {
    const read = parsePrescription(PHONE_TABLE);
    expect(read.medicines.map((m) => [m.name, m.dose, m.unit, m.frequency])).to.deep.equal([
      ["Qtripil Sr", "400", "mg", "daily"],
      ["Valparin Chrono", "500", "mg", "daily"],
      ["Oleptal Dt", "300", "mg", "twice_daily"],
      ["Qutipin Sr", "100", "mg", "daily"],
    ]);
    expect(read.medicines[1].notes).to.contain("For 6 months").and.to.contain("Generic: Sodium valproate");
  });

  it("reads 8 hourly doses printed as (O--O--O) and skips the investigations and the plain instructions", () => {
    const read = parsePrescription(HOURLY_LIST);
    expect(read.medicines.map((m) => m.name)).to.deep.equal(["Ospamox", "Lcf Kid", "Solvin Cold Af", "Omnacortil Drops", "Nasal Drops Xylona S", "P 125 Dt"]);
    expect(read.medicines[0].notes).to.equal("3 times a day · Every 8 hours · For 3 days");
    expect(read.medicines[4].notes).to.equal("Only when needed");
    expect(read.medicines[5]).to.include({ dose: "125", unit: "mg" });
  });

  it("does not hand a column of schedules to the wrong medicine, and the second pass fills what the first missed", () => {
    const columns = parsePrescription(SPLIT_COLUMNS);
    expect(columns.medicines.map((m) => [m.name, m.dose, m.notes])).to.deep.equal([["Pan D", undefined, undefined], ["Enzoflam", undefined, undefined], ["Novamox", undefined, undefined]]);
    const both = parsePrescriptionPasses([SPLIT_COLUMNS, SPLIT_ROWS]);
    expect(both.medicines.map((m) => [m.name, m.dose, m.unit])).to.deep.equal([["Pan D", "40", "mg"], ["Enzoflam", undefined, undefined], ["Novamox", "500", "mg"]]);
    expect(both.medicines[0].notes).to.contain("Before food").and.to.contain("For 3 days");
    expect(both.medicines[2].notes).to.contain("3 times a day");
  });

  it("keeps a medicine only one pass found, and says garbled only when every pass is", () => {
    expect(parsePrescriptionPasses(["", "1. Tab Metformin 500 mg BD"]).medicines.map((m) => m.name)).to.deep.equal(["Metformin"]);
    expect(parsePrescriptionPasses(["Tdl hrtmn Sml bg pbrt qwrt", "1. Tab Metformin 500 mg BD"]).garbled).to.equal(false);
  });
});

// Text the real engine gave for sample photos (the gray header band of the table was not read at all).
const REAL_TABLE_NO_HEAD = `Chief complaints
Fever, Body ache, , ,
Diagnosis
Typhoid fever
RABEKIND DSR 30MG+20MG                2 week(s) 1-0-0                               Before food
(30MG+20MG )
DOLO                                         1 week(s) 1-0-1                              After food
Paracetamol
ZIFI AZ                                       2 week(s) 1-0-1                               After food
SUPRADYN                                   1             0-1-0                              After food
month(s)
MACTOTAL                                      1              2 spoons full in the night before
month(s) _ sleep
Advice
Follow up after 15 days,
Electronically Signed by:`;

const REAL_TWO_COLUMNS = `Advised Investigations:   1. ? CXR   3. Tablet Ospamox 125 mg:
2. ? ADMISSION                        1 tablet - 8 hourly (O--O--O) X 3 Days
5. Drop Solvin Cold AF:
immo
Ihen mouse Once a day X 2 Days
7. Nasal Drops Xylona S:
As requred
8. Tablet P 125 DT (125 mg):
1 tablet - X SoS`;

const REAL_NOISY_TABLE = `3 day(s)
2.   Loan Enzoflam                                       1         -          1          - 1                   After Food
Morning       Afternoon       Night              Analgesics - Pain Killers minimum.
3 day(s)
3.   wa           500 mg             1        =         1         - 4                  After Food`;

describe("Prescription: what the real reader gave (pure)", () => {
  it("finds the rows of a table whose header band was not read, including a last row with no duration", () => {
    const read = parsePrescription(REAL_TABLE_NO_HEAD);
    expect(read.medicines.map((m) => m.name)).to.deep.equal(["Rabekind Dsr", "Dolo", "Zifi Az", "Supradyn", "Mactotal"]);
    expect(read.medicines[1].frequency).to.equal("twice_daily");
  });

  it("splits two columns read onto one line, so directions go to the medicine above and no investigation becomes a card", () => {
    const read = parsePrescription(REAL_TWO_COLUMNS);
    expect(read.medicines.map((m) => m.name)).to.deep.equal(["Ospamox", "Solvin Cold Af", "Nasal Drops Xylona S", "P 125 Dt"]);
    expect(read.medicines[0].notes).to.equal("3 times a day · Every 8 hours · For 3 days");
    // A "Then once a day" line with no dose line of its own above it is not put on the wrong drug.
    expect(read.medicines[1].notes).to.equal(undefined);
  });

  it("never gives a medicine the dose or directions of the next numbered line", () => {
    const read = parsePrescription(REAL_NOISY_TABLE);
    expect(read.medicines.map((m) => [m.name, m.dose])).to.deep.equal([["Loan Enzoflam", undefined]]);
  });

  it("counts a name misread by one letter as the same medicine in both passes", () => {
    const read = parsePrescriptionPasses(["5. Drop Solvin Cold AF:\n1 ml - 8 hourly (O--O--O) X 5 Days", "5. Drop Solin Cold AF:"]);
    expect(read.medicines).to.have.length(1);
    expect(read.medicines[0].notes).to.contain("For 5 days");
  });
});

describe("Prescription: preparing the photo for the reader (pure)", () => {
  it("puts words back into rows by position, and keeps a small line under a row apart", () => {
    const box = (x0: number, x1: number, y0: number, y1: number) => ({ x0, x1, y0, y1 });
    const text = rowsFromWords([
      { text: "week(s)", bbox: box(315, 380, 100, 120) },
      { text: "DOLO", bbox: box(10, 50, 100, 120) },
      { text: "1", bbox: box(300, 310, 101, 121) },
      { text: "Paracetamol", bbox: box(10, 90, 132, 144) },
    ]);
    expect(text.split("\n")).to.deep.equal(["DOLO   1 week(s)", "Paracetamol"]);
  });

  it("enlarges a small phone screenshot and hardly shrinks a full page", () => {
    const phone = scaleForOcr(828, 1792);
    expect(phone.width).to.be.greaterThan(1300);
    expect(Math.max(phone.width, phone.height)).to.be.at.most(3600);
    expect(scaleForOcr(1656, 2339).width).to.equal(1600);
  });

  it("inverts light and dark, and measures how dark a page is", () => {
    const px = new Uint8ClampedArray([10, 20, 30, 255, 255, 255, 255, 255]);
    invertGray(px);
    expect(Array.from(px)).to.deep.equal([245, 235, 225, 255, 0, 0, 0, 255]);
    expect(meanLuminance(new Uint8ClampedArray([0, 0, 0, 255]))).to.equal(0);
    expect(meanLuminance(new Uint8ClampedArray([255, 255, 255, 255]))).to.be.closeTo(255, 0.01);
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
    cy.wait(3000); // the app works the numbers out again after a pause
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
