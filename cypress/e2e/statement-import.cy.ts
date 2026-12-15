// The statement import end to end, with the real reader and the SBI parser on synthetic PDFs
// (cypress/fixtures/statements, made by make_fixture.py: every name and amount in them is invented).
import { typedDb } from "../../src/db/dexie";
import type { Debt } from "../../src/db/types";
import { debtKeyOf } from "../../src/features/finance/utils/debts";
import { E2E_PREMIUM_KEY } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "statement-test@example.com", name: "Statement Tester", pin: "123456" };
const PLAIN = "cypress/fixtures/statements/sbi-sample.pdf";
const LOCKED = "cypress/fixtures/statements/sbi-sample-locked.pdf";
const MISMATCH = "cypress/fixtures/statements/sbi-sample-mismatch.pdf";
const PASSWORD = "unlock-test";

// Device prefs and the other idb-keyval data, read with short-lived raw connections (see forecast.cy.ts).
const keyvalAll = (): Promise<unknown[]> =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open("keyval-store");
    open.onupgradeneeded = () => open.result.createObjectStore("keyval");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const req = db.transaction("keyval", "readonly").objectStore("keyval").getAll();
      req.onsuccess = () => {
        db.close();
        resolve(req.result);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    };
  });
const savedBalance = () => cy.wrap(null).then(() => keyvalAll()).then((all) => (all as Array<{ cashBalance?: { amount: number; asOf: string } | null }>).find((p) => p && "cashBalance" in p)?.cashBalance ?? null);

const txRows = () => cy.wrap(null).then(() => typedDb.transactions.where("userEmail").equals(user.email).filter((t) => !t.deleted).toArray());
const byName = <T extends { counterParty?: string }>(rows: T[], name: RegExp) => rows.find((r) => name.test(r.counterParty ?? ""));

const openImport = () => {
  // Statement import is a premium feature; local test accounts are on the free plan, so use the test switch.
  cy.visit("/finance", { onBeforeLoad: (win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1") });
  cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Transactions").click();
  cy.get('[data-cy="transactions-import-button"]', { timeout: 10000 }).click();
  cy.get('[data-cy="provider-sbi"]').click();
};
const upload = (file: string) => cy.get('input[type="file"][accept="application/pdf"]').selectFile(file, { force: true });
const choose = (person: RegExp, option: string | RegExp) => {
  cy.contains('[data-cy="label-row"]', person).find('[data-cy="label-select"]').click();
  cy.get("[data-radix-popper-content-wrapper]").contains(option).click();
  // Radix hands focus back to the select a moment after it closes
  cy.get("[data-radix-popper-content-wrapper]").should("not.exist");
};

describe("Importing an SBI statement", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("reads the statement and checks it against the statement's own summary", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="statement-check"]', { timeout: 40000 }).should("have.attr", "data-ok", "true").and("contain", "8 debits").and("contain", "4 credits").and("contain", "₹38,655.20").and("contain", "₹48,743.00");
    // 12 rows were read; the one transfer to yourself is set aside until you ask for it
    cy.contains("Found").parent().should("contain", "11");
    cy.contains("label", "Include 1 self-transfer").should("exist");
    cy.contains("Import 11 transactions").should("exist");
  });

  it("warns when what it read does not add up to the statement's summary", () => {
    openImport();
    upload(MISMATCH);
    cy.get('[data-cy="statement-check"]', { timeout: 40000 }).should("have.attr", "data-ok", "false").and("contain", "Read 8 debits").and("contain", "the statement says 9 debits").and("contain", "check the preview");
    cy.contains("Import 11 transactions").should("exist"); // a warning, not a block
  });

  it("offers the newest balance as your bank balance", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="statement-balance"]', { timeout: 40000 }).should("contain", "₹11,087.80").and("contain", "14 Dec, 2026");
  });

  it("lists only people under 'Needs a label', not shops, bills, lenders or cash", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="label-panel"]', { timeout: 40000 }).should("exist");
    cy.get('[data-cy="label-row"]').should("have.length", 5);
    ["ravikumar", "deenas", "amrishk", "mr sam", "adityak"].forEach((n) => cy.get('[data-cy="label-row"]').contains(new RegExp(n, "i")).should("exist"));
    ["kreditbee", "tangedco", "rapido", "acmecorp", "atm", "cash", "sbi transaction"].forEach((n) => cy.get('[data-cy="label-panel"]').contains(new RegExp(n, "i")).should("not.exist"));
    cy.get('[data-cy="label-row"]').contains(/ravikumar/i).parents('[data-cy="label-row"]').should("contain", "1 payment").and("contain", "₹16,000 out");
  });

  it("imports with the labels chosen, remembers them, and sets the balance", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="label-panel"]', { timeout: 40000 }).should("exist");
    choose(/ravikumar/i, "Bills & Utilities");
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("Statement imported", { timeout: 15000 }).should("exist");
    cy.contains("Import successful!").should("exist");

    txRows().then((rows) => {
      expect(rows).to.have.length(11);
      expect(rows.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0)).to.be.closeTo(38655.2, 0.001);
      expect(rows.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0)).to.be.closeTo(48593, 0.001); // the self transfer is left out
      expect(byName(rows, /kreditbee/i)).to.include({ category: "EMI & Loans", amount: 3606, type: "expense" });
      expect(byName(rows, /ravikumar/i)).to.include({ category: "Bills & Utilities", amount: 16000 }); // the label
      expect(byName(rows, /tangedco/i)).to.include({ category: "Bills & Utilities", amount: 2880 });
      expect(byName(rows, /rapido/i)).to.include({ category: "Transportation", amount: 120 });
      expect(byName(rows, /deenas/i)).to.include({ category: "Other Income", amount: 3493, type: "income" });
      expect(byName(rows, /adityak/i)).to.include({ category: "Other", amount: 10000 }); // nothing chosen: left as Other
      expect(rows.every((r) => r.bankName === "State Bank of India")).to.equal(true);
      expect(rows[0].tags).to.include.members(["imported", "sbi"]);
    });

    cy.wrap(null).then(() => typedDb.aiMemory.where("userEmail").equals(user.email).toArray()).then((memory) => {
      const rule = memory.find((m) => m.kind === "category_rule");
      expect(rule, "category rule").to.not.equal(undefined);
      expect(rule).to.include({ subject: "ravikumar", content: "Bills & Utilities" });
      expect(memory.filter((m) => m.kind === "category_rule")).to.have.length(1); // only the person that was labelled
    });
    // (the toasts replace one another, so the last one is what can be relied on)
    cy.contains("Balance updated").should("exist");
    savedBalance().should("deep.equal", { amount: 11087.8, asOf: "2026-12-14" });
  });

  it("uses a rule saved earlier, so a known person needs no label next time", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="label-panel"]', { timeout: 40000 }).should("exist");
    choose(/ravikumar/i, "Education");
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("Import successful!", { timeout: 15000 }).should("exist");

    cy.contains("button", "Import another").click();
    cy.get('[data-cy="provider-sbi"]').click();
    upload(PLAIN);
    cy.get('[data-cy="label-panel"]', { timeout: 40000 }).should("exist");
    cy.get('[data-cy="label-row"]').should("have.length", 4);
    cy.get('[data-cy="label-panel"]').contains(/ravikumar/i).should("not.exist");
    // and the preview already shows the saved category for that person
    cy.contains("Ravikumar").parents(".flex").first().should("contain", "Education");
    // everything is a duplicate of the first import, so nothing new would be added
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("No new transactions added", { timeout: 15000 }).should("exist");
    txRows().should("have.length", 11);
  });

  it("links a person's payments to money you owe or are owed, the right way round", () => {
    const now = Date.now();
    const debt = (id: string, person: string, direction: Debt["direction"], amount: number): Debt => ({
      id, userEmail: user.email, person, normalizedPerson: person.toLowerCase(), direction, amount, date: "2026-11-01",
      debtKey: debtKeyOf(person, direction, amount, "2026-11-01"), createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
    });
    cy.wrap(null).then(() => typedDb.debts.bulkAdd([debt("d-owe", "Adityak", "i_owe", 25000), debt("d-owed", "Deenas", "owed_to_me", 3493)]));
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="label-panel"]', { timeout: 40000 }).should("exist");
    choose(/adityak/i, "Adityak (you owe)");
    choose(/deenas/i, "Deenas (owes you)");
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("Import successful!", { timeout: 15000 }).should("exist");
    txRows().then((rows) => {
      expect(byName(rows, /adityak/i)).to.include({ debtId: "d-owe", category: "EMI & Loans", type: "expense", amount: 10000 });
      expect(byName(rows, /deenas/i)).to.include({ debtId: "d-owed", category: "Reimbursement", type: "income", amount: 3493 });
    });
    // and what they paid counts against the debts
    cy.visit("/finance");
    cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Commitments").click();
    cy.get('[data-cy="debt-card"][data-person="Adityak"] [data-cy="debt-remaining"]').should("have.text", "₹15,000 left");
    cy.get('[data-cy="debt-card"][data-person="Deenas"] [data-cy="debt-status"]').should("have.text", "Settled");
  });

  it("keeps the balance if you switch it off, and never replaces a newer one with an older statement", () => {
    openImport();
    upload(PLAIN);
    cy.get('[data-cy="statement-balance"]', { timeout: 40000 }).should("be.visible");
    cy.get("#use-balance").click();
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("Import successful!", { timeout: 15000 }).should("exist");
    savedBalance().should("equal", null);
  });

  it("includes your own transfers only when asked", () => {
    openImport();
    upload(PLAIN);
    cy.contains("Import 11 transactions", { timeout: 40000 }).should("exist");
    cy.get("#self-toggle").click();
    cy.contains("Import 12 transactions").should("exist");
    cy.contains("Self Transfer").should("exist");
  });
});

describe("Importing a locked statement", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("asks for the password, says when it is wrong, and reads the file once it is right", () => {
    openImport();
    upload(LOCKED);
    cy.get('[data-cy="statement-password-form"]', { timeout: 40000 }).should("contain", "is locked");
    cy.contains("Locked statement").should("exist");
    cy.get('[data-cy="statement-unlock"]').should("be.disabled");

    cy.get('[data-cy="statement-password"]').type("not-the-password");
    cy.get('[data-cy="statement-unlock"]').click();
    cy.get('[data-cy="statement-password-error"]', { timeout: 40000 }).should("contain", "did not open the file");
    cy.get('[data-cy="statement-password"]').should("have.value", ""); // it was cleared as soon as it was used

    cy.get('[data-cy="statement-password"]').type(`${PASSWORD}{enter}`);
    cy.get('[data-cy="statement-check"]', { timeout: 40000 }).should("have.attr", "data-ok", "true");
    cy.contains("Import 11 transactions").should("exist");
  });

  it("goes back from the password step without reading anything", () => {
    openImport();
    upload(LOCKED);
    cy.get('[data-cy="statement-password-form"]', { timeout: 40000 }).should("exist");
    cy.contains("button", "Back").click();
    cy.contains("Drop your").should("exist");
    txRows().should("have.length", 0);
  });

  it("does not leave the password anywhere on the device", () => {
    openImport();
    upload(LOCKED);
    cy.get('[data-cy="statement-password"]', { timeout: 40000 }).type(`${PASSWORD}{enter}`);
    cy.get('[data-cy="statement-check"]', { timeout: 40000 }).should("exist");
    cy.contains("button", "Import 11 transactions").click();
    cy.contains("Import successful!", { timeout: 15000 }).should("exist");

    cy.window().then((win) => {
      const web = JSON.stringify({ ...win.localStorage }) + JSON.stringify({ ...win.sessionStorage });
      expect(web).not.to.contain(PASSWORD);
    });
    cy.wrap(null).then(async () => {
      const tables = await Promise.all(typedDb.tables.map(async (t) => JSON.stringify(await t.toArray())));
      expect(tables.join("")).not.to.contain(PASSWORD);
      expect(JSON.stringify(await keyvalAll())).not.to.contain(PASSWORD);
    });
    // and the page itself no longer holds it
    cy.document().then((doc) => expect(doc.body.innerHTML).not.to.contain(PASSWORD));
  });
});
