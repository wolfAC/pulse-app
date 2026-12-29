// Amounts keep their decimals, and a new entry gets the user's own day, also just after midnight.
import { typedDb } from "../../src/db/dexie";
import { toLocalDateKey } from "../../src/utils/date-key";
import { clearIDB, createAndLoginUser, patchPrefs } from "../support/constants";

const testUser = { email: "amounts@example.com", name: "Amount Tester", pin: "123456" };
const AMOUNT = '[data-cy="currency-amount-input"]';
const SAVE = 'button[form="finance-transaction-form"]';

/** A moment today at which the local day and the UTC day differ (none exists in the UTC zone itself). */
function whenDaysDiffer(): Date {
  const now = new Date();
  const eastOfUtc = now.getTimezoneOffset() < 0;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), eastOfUtc ? 0 : 23, eastOfUtc ? 10 : 50);
}

function openNewExpense() {
  cy.visit("/finance/transaction/add");
  cy.get(AMOUNT, { timeout: 30000 }).should("be.visible");
}

function saveAs(category: string) {
  cy.get('[data-cy="transaction-category-select"]').click();
  cy.get('[role="option"]').contains(category).click();
  cy.get('[role="option"]').should("not.exist");
  cy.get(SAVE).should("not.be.disabled").click();
}

const savedTransactions = () => cy.wrap(null).then(() => typedDb.transactions.toArray());

describe("Amounts and dates", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    createAndLoginUser(testUser);
  });

  it("keeps the decimal point while typing and saves the exact amount", () => {
    openNewExpense();
    cy.get(AMOUNT).type("12.");
    cy.get(AMOUNT).should("have.value", "12.").type("50");
    cy.get(AMOUNT).should("have.value", "12.50");
    // A third decimal is not taken
    cy.get(AMOUNT).type("9").should("have.value", "12.50");
    cy.get(AMOUNT).clear().should("have.value", "").type("0.05").should("have.value", "0.05");
    cy.get(AMOUNT).clear().type(".5").should("have.value", "0.5");
    cy.get(AMOUNT).clear().type("1234567.89").should("have.value", "12,34,567.89");
    // Backspace walks through the separators
    cy.get(AMOUNT).type("{backspace}{backspace}{backspace}{backspace}").should("have.value", "1,23,456");
    // A digit put in the middle keeps the cursor where it was
    cy.get(AMOUNT).clear().type("1234").type("{leftArrow}{leftArrow}56").should("have.value", "1,25,634");
    cy.get(AMOUNT).clear().type("12.50");
    saveAs("Shopping");
    cy.contains("Transaction", { timeout: 10000 }).should("exist");
    cy.wait(1000);
    savedTransactions().should((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0].amount).to.equal(12.5);
    });
  });

  it("reads euros, where a dot groups thousands", () => {
    patchPrefs({ currency: "EUR" });
    openNewExpense();
    cy.get(AMOUNT).type("12345").should("have.value", "12.345");
    cy.get(AMOUNT).type(".5").should("have.value", "12.345,5");
    cy.get(AMOUNT).clear().type("7,25").should("have.value", "7,25");
  });

  it("gives a new expense today's date just after midnight", function () {
    const moment = whenDaysDiffer();
    if (moment.getTimezoneOffset() === 0) this.skip();
    cy.clock(moment, ["Date"]);
    openNewExpense();
    cy.get(AMOUNT).type("40");
    saveAs("Shopping");
    cy.wait(1000);
    savedTransactions().should((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0].transactionDate.slice(0, 10)).to.equal(toLocalDateKey(moment));
    });
  });
});
