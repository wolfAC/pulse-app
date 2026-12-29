import Dexie from "dexie";
import { typedDb } from "../../src/db/dexie";
import { dbSchema, dbSchemaV10, dbSchemaV9 } from "../../src/db/schema";
import type { Debt, Loan, RecurringTransaction } from "../../src/db/types";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "loans-backup@example.com", name: "Backup Tester", pin: "123456" };

const seed = () => {
  const now = Date.now();
  const loan: Loan = {
    id: "loan-b1", userEmail: user.email, title: "Car loan", normalizedTitle: "car loan", lender: "HDFC Bank", principal: 500000,
    annualRatePct: 9, rateType: "reducing", tenureMonths: 60, emiAmount: 10379.18, totalPayable: 622750.8, totalInterest: 122750.8,
    firstEmiDate: "2026-01-10", status: "active", recurringId: "rec-b1", createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  const rec: RecurringTransaction = {
    id: "rec-b1", userEmail: user.email, title: "Car loan EMI", category: "EMI & Loans", counterParty: "HDFC Bank", amount: 10379.18, type: "expense",
    frequency: "monthly", anchorDay: 10, nextDueDate: "2027-02-10", isActive: true, loanId: "loan-b1", recurringKey: "car loan emi|10379.18|monthly",
    createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  const debt: Debt = {
    id: "debt-b1", userEmail: user.email, person: "Aditya", normalizedPerson: "aditya", direction: "i_owe", amount: 25000, date: "2026-03-01",
    debtKey: "aditya|i_owe|25000|2026-03-01|", createdAt: now, updatedAt: now, deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  return cy.wrap(null).then(() => typedDb.loans.add(loan)).then(() => typedDb.recurringTransactions.add(rec)).then(() => typedDb.debts.add(debt));
};

const exportFile = () => `${Cypress.config("downloadsFolder")}/backup-${new Date().toISOString().split("T")[0]}.json`;

describe("Loans and recurring payments in backups", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("exports them, and restores them on a wiped device", () => {
    seed();
    cy.visit("/settings");
    cy.get('[data-cy="settings-data"]').click();
    cy.get('[data-cy="settings-export"]').click();
    cy.contains("Export complete").should("be.visible");
    cy.readFile(exportFile()).then((backup) => {
      expect(backup.data.loans).to.have.length(1);
      expect(backup.data.loans[0]).to.include({ id: "loan-b1", title: "Car loan", emiAmount: 10379.18 });
      expect(backup.data.recurringTransactions).to.have.length(1);
      expect(backup.data.recurringTransactions[0]).to.include({ id: "rec-b1", loanId: "loan-b1", frequency: "monthly" });
      expect(backup.data.debts).to.have.length(1);
      expect(backup.data.debts[0]).to.include({ id: "debt-b1", person: "Aditya", direction: "i_owe", amount: 25000 });
    });

    clearIDB();
    createAndLoginUser(user);
    cy.wrap(null).then(() => typedDb.loans.count()).should("equal", 0);
    cy.visit("/settings");
    cy.get('[data-cy="settings-data"]').click();
    cy.get('input[type="file"][accept=".json"]').selectFile(exportFile(), { force: true });
    cy.contains("Import complete").should("be.visible");
    cy.wrap(null).then(() => typedDb.loans.get("loan-b1")).then((loan) => {
      expect(loan).to.include({ title: "Car loan", principal: 500000, tenureMonths: 60, recurringId: "rec-b1" });
    });
    cy.wrap(null).then(() => typedDb.recurringTransactions.get("rec-b1")).then((rec) => {
      expect(rec).to.include({ title: "Car loan EMI", loanId: "loan-b1", nextDueDate: "2027-02-10" });
    });
    cy.wrap(null).then(() => typedDb.debts.get("debt-b1")).then((d) => {
      expect(d).to.include({ person: "Aditya", direction: "i_owe", amount: 25000 });
    });
  });

  it("restoring a backup made before loans existed leaves this device's loans alone", () => {
    seed();
    cy.visit("/settings");
    cy.get('[data-cy="settings-data"]').click();
    cy.get('[data-cy="settings-export"]').click();
    cy.contains("Export complete").should("be.visible");
    const old = `${Cypress.config("downloadsFolder")}/backup-before-loans.json`;
    cy.readFile(exportFile()).then((backup) => {
      delete backup.data.loans;
      delete backup.data.recurringTransactions;
      delete backup.data.debts;
      cy.writeFile(old, backup);
    });
    cy.reload();
    cy.get('[data-cy="settings-data"]').click();
    cy.get('input[type="file"][accept=".json"]').selectFile(old, { force: true });
    cy.contains("Import complete").should("be.visible");
    cy.wrap(null).then(() => typedDb.loans.get("loan-b1")).should("exist");
    cy.wrap(null).then(() => typedDb.recurringTransactions.get("rec-b1")).should("exist");
    cy.wrap(null).then(() => typedDb.debts.get("debt-b1")).should("exist");
  });
});

describe("Database upgrades", () => {
  const NAME = "pulse-upgrade-test";

  beforeEach(() => {
    cy.wrap(Dexie.delete(NAME));
  });

  after(() => {
    cy.wrap(Dexie.delete(NAME));
  });

  it("upgrades a version 9 device: keeps existing data, adds the loans and debts tables and the new indexes", () => {
    cy.wrap(null).then(async () => {
      // A device that is still on version 9
      const old = new Dexie(NAME);
      old.version(9).stores(dbSchemaV9);
      await old.open();
      expect(old.tables.map((t) => t.name)).not.to.include("loans");
      await old.table("transactions").add({ id: "t1", userEmail: "a@b.c", amount: 10, type: "expense", category: "Other", transactionDate: "2026-01-01T00:00:00.000Z" });
      await old.table("recurringTransactions").add({ id: "r0", amount: 5, frequency: "monthly", nextDueDate: "2026-01-01", createdAt: 1 });
      old.close();

      // The same device after the update: version 10 declared on top of version 9, as in src/db/dexie.ts
      const upgraded = new Dexie(NAME);
      upgraded.version(9).stores(dbSchemaV9);
      upgraded.version(10).stores(dbSchemaV10);
      upgraded.version(11).stores(dbSchema);
      await upgraded.open();
      expect(upgraded.tables.map((t) => t.name)).to.include.members(["loans", "debts"]);
      expect(await upgraded.table("transactions").get("t1")).to.include({ id: "t1", amount: 10 });
      expect(await upgraded.table("recurringTransactions").get("r0")).to.include({ id: "r0" });

      // Querying an index that doesn't exist throws, so these prove the new indexes are there.
      await upgraded.table("loans").add({ id: "l1", userEmail: "a@b.c", normalizedTitle: "car", status: "active" });
      expect(await upgraded.table("loans").where("userEmail").equals("a@b.c").count()).to.equal(1);
      expect(await upgraded.table("transactions").where("loanId").equals("none").count()).to.equal(0);
      expect(await upgraded.table("recurringTransactions").where("userEmail").equals("a@b.c").count()).to.equal(0);
      expect(await upgraded.table("recurringTransactions").where("recurringKey").equals("x").count()).to.equal(0);
      expect(await upgraded.table("transactions").where("debtId").equals("none").count()).to.equal(0);
      expect(await upgraded.table("debts").where("expenseId").equals("none").count()).to.equal(0);
      upgraded.close();
    });
  });

  it("upgrades a version 10 device to 11: loans and recurring payments are kept, debts are added", () => {
    cy.wrap(null).then(async () => {
      const old = new Dexie(NAME);
      old.version(10).stores(dbSchemaV10);
      await old.open();
      expect(old.tables.map((t) => t.name)).not.to.include("debts");
      await old.table("loans").add({ id: "l1", userEmail: "a@b.c", normalizedTitle: "car", status: "active" });
      await old.table("recurringTransactions").add({ id: "r1", userEmail: "a@b.c", recurringKey: "k", nextDueDate: "2026-01-01" });
      await old.table("transactions").add({ id: "t1", userEmail: "a@b.c", amount: 5, type: "expense", loanId: "l1" });
      old.close();

      const upgraded = new Dexie(NAME);
      upgraded.version(10).stores(dbSchemaV10);
      upgraded.version(11).stores(dbSchema);
      await upgraded.open();
      expect(upgraded.tables.map((t) => t.name)).to.include("debts");
      expect(await upgraded.table("loans").get("l1")).to.include({ id: "l1", status: "active" });
      expect(await upgraded.table("recurringTransactions").get("r1")).to.include({ id: "r1" });
      expect(await upgraded.table("transactions").where("loanId").equals("l1").count()).to.equal(1);
      await upgraded.table("debts").add({ id: "d1", userEmail: "a@b.c", normalizedPerson: "ravi", direction: "owed_to_me", debtKey: "k" });
      expect(await upgraded.table("debts").where("normalizedPerson").equals("ravi").count()).to.equal(1);
      expect(await upgraded.table("debts").where("debtKey").equals("k").count()).to.equal(1);
      upgraded.close();
    });
  });

  it("is what the app itself declares", () => {
    cy.wrap(null).then(async () => {
      await typedDb.open();
      expect(typedDb.verno).to.equal(14);
      expect(typedDb.tables.map((t) => t.name)).to.include.members(["loans", "recurringTransactions", "debts", "workDays"]);
    });
  });
});
