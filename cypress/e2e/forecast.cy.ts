import { typedDb } from "../../src/db/dexie";
import type { Loan, RecurringTransaction } from "../../src/db/types";
import { buildDomainContext, type AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { recurringKeyOf, todayLocal } from "../../src/features/finance/utils/recurrence";
import { financeAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "forecast-test@example.com", name: "Forecast Tester", pin: "123456" };

// Device prefs live in idb-keyval's default store. Raw, short-lived connections are used here: a
// connection left open by the spec would block the next test from clearing the database.
type StoredPrefs = { cashBalance?: { amount: number; asOf: string } | null };
const prefsStore = <T,>(run: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode): Promise<T> =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open("keyval-store");
    open.onupgradeneeded = () => open.result.createObjectStore("keyval");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const req = run(db.transaction("keyval", mode).objectStore("keyval"));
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
const readPrefs = () => prefsStore<StoredPrefs | undefined>((s) => s.get("pulse-prefs"), "readonly");
const writePrefs = (prefs: StoredPrefs) => prefsStore((s) => s.put(prefs, "pulse-prefs"), "readwrite");

const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayLocal(d);
};

const baseRec = (over: Partial<RecurringTransaction> & { id: string; title: string }): RecurringTransaction => {
  const row: RecurringTransaction = {
    userEmail: user.email,
    category: "EMI & Loans",
    amount: 10000,
    type: "expense",
    frequency: "monthly",
    anchorDay: Number((over.nextDueDate ?? dayOffset(1)).slice(8)),
    nextDueDate: dayOffset(1),
    isActive: true,
    recurringKey: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    deleted: false,
    sourceDevice: "web",
    syncVersion: 1,
    ...over,
  };
  row.recurringKey = recurringKeyOf(row.title, row.amount, row.frequency);
  return row;
};

/** A 10-month loan of 10,000 a month with the first EMI tomorrow, plus a salary 18 days from now. */
const seedScenario = (opts: { salary?: boolean; weekly?: boolean; emiDue?: string } = {}) => {
  const due = opts.emiDue ?? dayOffset(1);
  const loan: Loan = {
    id: "loan-a", userEmail: user.email, title: "Loan A", normalizedTitle: "loan a", principal: 100000, annualRatePct: 0, rateType: "reducing",
    tenureMonths: 10, emiAmount: 10000, totalPayable: 100000, totalInterest: 0, firstEmiDate: due, status: "active", recurringId: "rec-a",
    createdAt: Date.now(), updatedAt: Date.now(), deleted: false, sourceDevice: "web", syncVersion: 1,
  };
  const rows = [baseRec({ id: "rec-a", title: "Loan A EMI", nextDueDate: due, loanId: "loan-a", endDate: dayOffset(300) })];
  if (opts.salary !== false) rows.push(baseRec({ id: "rec-s", title: "Salary", type: "income", category: "Salary", amount: 45000, nextDueDate: dayOffset(18) }));
  if (opts.weekly) rows.push(baseRec({ id: "rec-w", title: "Weekly maid", category: "Personal Care", amount: 910, frequency: "weekly", nextDueDate: dayOffset(3) }));
  return cy
    .wrap(null)
    .then(() => typedDb.loans.add(loan))
    .then(() => typedDb.recurringTransactions.bulkAdd(rows));
};

const openCommitments = () => {
  cy.visit("/finance");
  cy.get('[data-cy="finance-tabs"]', { timeout: 15000 }).contains("Commitments").click();
  cy.get('[data-cy="recurring-section"]', { timeout: 10000 }).should("exist");
};

describe("Looking ahead", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("shows what is still owed and when it ends", () => {
    seedScenario({ weekly: true });
    openCommitments();
    cy.get('[data-cy="debt-overview"]').within(() => {
      cy.get('[data-cy="debt-total"]').should("have.text", "₹1,00,000");
      cy.get('[data-cy="debt-free-date"]').invoke("text").should("match", /^\d{1,2} [A-Za-z]{3,4} \d{4}$/);
      // 10,000 a month on the loan plus 910 a week, as a monthly figure
      cy.get('[data-cy="debt-monthly"]').should("have.text", "₹13,943.33");
      cy.get('[data-cy="debt-open-ended"]').should("not.exist"); // the weekly item is not an EMI & Loans one
      cy.get('[data-cy="debt-item"]').should("have.length", 1);
    });
  });

  it("lists loan payments that have no end date instead of guessing", () => {
    seedScenario();
    cy.wrap(null).then(() => typedDb.recurringTransactions.add(baseRec({ id: "rec-w", title: "Indhu weekly", amount: 910, frequency: "weekly", nextDueDate: dayOffset(3) })));
    openCommitments();
    cy.get('[data-cy="debt-open-ended"]').should("contain", "Indhu weekly").and("contain", "not the whole picture");
    cy.get('[data-cy="debt-item"]').should("have.length", 2);
  });

  it("works out what is left a day after the fixed payments", () => {
    seedScenario();
    openCommitments();
    // a month with the salary in it: 45,000 less 10,000 over the days of that month
    cy.get('[data-cy="debt-left-per-day"]').invoke("text").should("match", /^₹[\d,]+(\.\d\d)?$/);
    cy.get('[data-cy="forecast-row"]').should("have.length.greaterThan", 5);
  });

  it("warns when the balance won't cover tomorrow's EMI, and the balance is kept on this device", () => {
    seedScenario();
    openCommitments();
    cy.get('[data-cy="forecast-shortfall"]').should("not.exist");
    cy.get('[data-cy="forecast-balance-note"]').should("contain", "Set it to get warnings");
    cy.get('[data-cy="forecast-balance-input"]').type("5275.60");
    cy.get('[data-cy="forecast-balance-save"]').click();
    cy.contains("Balance saved").should("exist");

    cy.get('[data-cy="forecast-shortfall"]', { timeout: 10000 })
      .should("contain", "may fall short")
      .and("contain", "₹4,724.40")
      .and("contain", "Loan A EMI")
      .and("contain", "₹10,000");
    cy.get('[data-cy="forecast-balance-note"]').should("contain", "₹5,275.6");
    cy.wrap(null).then(() => readPrefs()).then((prefs) => {
      expect(prefs?.cashBalance).to.deep.equal({ amount: 5275.6, asOf: todayLocal() });
    });
    // the salary arrives before the next EMI, so the balance recovers
    cy.get('[data-cy="forecast-balance"]').should("have.length.greaterThan", 3);
  });

  it("shows the lowest point instead of a warning when the balance is enough", () => {
    seedScenario();
    openCommitments();
    cy.get('[data-cy="forecast-balance-input"]').type("500000");
    cy.get('[data-cy="forecast-balance-save"]').click();
    cy.get('[data-cy="forecast-ok"]', { timeout: 10000 }).should("contain", "should stay above zero");
    cy.get('[data-cy="forecast-shortfall"]').should("not.exist");
  });

  it("forgets the balance when cleared, and stops warning", () => {
    seedScenario();
    openCommitments();
    cy.get('[data-cy="forecast-balance-input"]').type("5275.60");
    cy.get('[data-cy="forecast-balance-save"]').click();
    cy.get('[data-cy="forecast-shortfall"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="forecast-balance-clear"]').click();
    cy.contains("Balance cleared").should("exist");
    cy.get('[data-cy="forecast-shortfall"]').should("not.exist");
    cy.get('[data-cy="forecast-balance"]').first().should("have.text", "-");
  });

  it("changes how far ahead it looks", () => {
    seedScenario();
    openCommitments();
    cy.get('[data-cy="forecast-horizon-6"]').should("have.attr", "aria-checked", "true");
    cy.get('[data-cy="forecast-row"]').its("length").then((six) => {
      cy.get('[data-cy="forecast-horizon-3"]').click();
      cy.get('[data-cy="forecast-horizon-3"]').should("have.attr", "aria-checked", "true");
      cy.get('[data-cy="forecast-row"]').its("length").should("be.lessThan", six);
      cy.get('[data-cy="forecast-horizon-12"]').click();
      cy.get('[data-cy="forecast-row"]').its("length").should("be.greaterThan", six);
    });
  });

  it("lists what the forecast assumes", () => {
    seedScenario();
    openCommitments();
    cy.get('[data-cy="forecast-assumptions"] summary').click();
    cy.get('[data-cy="forecast-assumptions"]').should("contain", "recurring income").and("contain", "No new loans");
  });

  it("shows nothing when there is nothing to look ahead at", () => {
    openCommitments();
    cy.get('[data-cy="debt-overview"]').should("not.exist");
    cy.get('[data-cy="forecast-card"]').should("not.exist");
  });
});

describe("Looking ahead: warnings and the assistant", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  type Note = { title: string; type: string; category: string; priority: string; sourceId?: string };
  const waitForNotes = (match: (n: Note) => boolean, tries = 30): Cypress.Chainable<Note[]> =>
    cy
      .wrap(null)
      .then(() => typedDb.notifications.where("userEmail").equals(user.email).toArray())
      .then((all) => {
        const found = (all as unknown as Note[]).filter(match);
        if (found.length || tries <= 0) return cy.wrap(found);
        return cy.wait(500).then(() => waitForNotes(match, tries - 1));
      });

  it("sends a warning when a payment due within a week can't be covered", () => {
    seedScenario();
    cy.wrap(null).then(() => writePrefs({ cashBalance: { amount: 5275.6, asOf: todayLocal() } }));
    cy.visit("/");
    waitForNotes((n) => n.title === `Balance may fall short on ${dayOffset(1)}`).then((found) => {
      expect(found).to.have.length(1);
      expect(found[0]).to.include({ type: "warning", category: "finance", priority: "high", sourceId: `shortfall:${dayOffset(1)}` });
    });
  });

  it("sends no warning without a balance, even though the EMI is due", () => {
    seedScenario({ emiDue: todayLocal() });
    cy.visit("/");
    // the due reminder proves the check ran
    waitForNotes((n) => n.title === "Payment due: Loan A EMI").then((found) => expect(found).to.have.length(1));
    cy.wrap(null).then(() => typedDb.notifications.where("userEmail").equals(user.email).toArray()).then((all) => {
      expect(all.filter((n) => n.title.startsWith("Balance may fall short"))).to.have.length(0);
    });
  });

  it("sends no warning when the balance covers it", () => {
    seedScenario({ emiDue: todayLocal() });
    cy.wrap(null).then(() => writePrefs({ cashBalance: { amount: 90000, asOf: todayLocal() } }));
    cy.visit("/");
    waitForNotes((n) => n.title === "Payment due: Loan A EMI").then((found) => expect(found).to.have.length(1));
    cy.wrap(null).then(() => typedDb.notifications.where("userEmail").equals(user.email).toArray()).then((all) => {
      expect(all.filter((n) => n.title.startsWith("Balance may fall short"))).to.have.length(0);
    });
  });

  it("the analytics worker adds the outlook for the assistant", () => {
    seedScenario();
    cy.wrap(null).then(() => writePrefs({ cashBalance: { amount: 5275.6, asOf: todayLocal() } }));
    cy.wrap(null).then(() => typedDb.analyticsCache.delete(`fin_${user.email}`));
    cy.visit("/");
    type Cache = { data: { outlook?: { totalLeft: number; monthlyCommitments: number; balanceKnown: boolean; debtFreeDate: string | null; firstShortfall?: { date: string; shortBy: number; cause: string }; nextMonth?: { committed: number } } } };
    const poll = (tries: number): Cypress.Chainable<Cache | undefined> =>
      cy
        .wrap(null)
        .then(() => typedDb.analyticsCache.get(`fin_${user.email}`))
        .then((entry) => {
          const found = entry as unknown as Cache | undefined;
          if (found?.data?.outlook || tries <= 0) return cy.wrap(found);
          return cy.wait(500).then(() => poll(tries - 1));
        });
    poll(40).then((entry) => {
      const o = entry?.data.outlook;
      expect(o, "outlook").to.not.equal(undefined);
      expect(o).to.include({ totalLeft: 100000, monthlyCommitments: 10000, balanceKnown: true });
      expect(o!.debtFreeDate).to.match(/^\d{4}-\d{2}-\d{2}$/);
      expect(o!.firstShortfall).to.include({ date: dayOffset(1), shortBy: 4724.4, cause: "Loan A EMI" });
    });
  });
});

describe("Looking ahead: what the assistant is told", () => {
  const withOutlook = (outlook: unknown) => ({ finance: { ...financeAnalytics, outlook } }) as unknown as AnalyticsInput;

  it("states the debts, next month and any shortfall in plain figures", () => {
    const ctx = buildDomainContext(
      "finance",
      withOutlook({
        totalLeft: 114400,
        monthlyCommitments: 17543.33,
        debtFreeDate: "2027-09-15",
        openEnded: ["Indhu weekly"],
        balanceKnown: true,
        nextMonth: { month: "2027-01", income: 45000, committed: 15519, everyday: 3100, net: 26381, leftPerDay: 951 },
        firstShortfall: { date: "2026-12-15", shortBy: 4724.4, cause: "Loan A EMI", causeAmount: 10000 },
      }),
      1000,
    );
    expect(ctx.text).to.contain("Debt overview: 114400 left to pay in total; 17543.33 goes out every month in fixed payments; everything with an end date is paid by 2027-09-15; no end date set for Indhu weekly");
    expect(ctx.text).to.match(/Forecast for [A-Za-z]+ 2027: income 45000, fixed payments 15519, everyday spending about 3100, left 26381 \(951 a day after fixed payments\)/);
    expect(ctx.text).to.contain("Warning: balance may fall short on 2026-12-15 by 4724.4 (Loan A EMI 10000 due)");
  });

  it("says nothing about the future when there is no outlook", () => {
    const ctx = buildDomainContext("finance", { finance: financeAnalytics } as unknown as AnalyticsInput, 1000);
    expect(ctx.text).not.to.contain("Debt overview");
    expect(ctx.text).not.to.contain("Forecast for");
    expect(ctx.text).not.to.contain("Warning:");
  });
});
