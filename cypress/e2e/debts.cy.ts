import { typedDb } from "../../src/db/dexie";
import type { Debt } from "../../src/db/types";
import { buildDomainContext, type AnalyticsInput } from "../../src/features/ai/utils/ai-context";
import { debtKeyOf, normalizePerson } from "../../src/features/finance/utils/debts";
import { todayLocal } from "../../src/features/finance/utils/recurrence";
import { actAsPremium, financeAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "debts-test@example.com", name: "Debts Tester", pin: "123456" };

const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return todayLocal(d);
};

type SeedTx = { id: string; type: "income" | "expense"; amount: number; category?: string; counterParty?: string; debtId?: string; day?: string };
const seedTx = (rows: SeedTx[]) =>
  cy.wrap(null).then(() =>
    typedDb.transactions.bulkAdd(
      rows.map((r) => ({
        id: r.id,
        userEmail: user.email,
        type: r.type,
        amount: r.amount,
        category: r.category ?? (r.type === "income" ? "Other Income" : "Other"),
        counterParty: r.counterParty,
        debtId: r.debtId,
        transactionDate: new Date(r.day ?? todayLocal()).toISOString(),
        syncStatus: "pending" as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        deleted: false,
        sourceDevice: "web",
        syncVersion: 1,
      })),
    ),
  );

const seedDebt = (over: Partial<Debt> & { id: string; person: string }) => {
  const row: Debt = {
    userEmail: user.email,
    normalizedPerson: normalizePerson(over.person),
    direction: "owed_to_me",
    amount: 2000,
    date: dayOffset(-10),
    debtKey: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    deleted: false,
    sourceDevice: "web",
    syncVersion: 1,
    ...over,
  };
  row.debtKey = debtKeyOf(row.person, row.direction, row.amount, row.date, row.expenseId);
  return cy.wrap(null).then(() => typedDb.debts.add(row));
};

const debtRows = () => cy.wrap(null).then(() => typedDb.debts.where("userEmail").equals(user.email).toArray());
const txRows = () => cy.wrap(null).then(() => typedDb.transactions.where("userEmail").equals(user.email).filter((t) => !t.deleted).toArray());

const openCommitments = () => {
  cy.visit("/finance");
  cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Commitments").click();
  cy.get('[data-cy="debts-section"]', { timeout: 10000 }).should("exist");
};
const card = (person: string) => cy.get(`[data-cy="debt-card"][data-person="${person}"]`);
/** A record's figures and actions are in the pop-up its row opens. An open one is closed first. */
const openDebt = (person: string) => {
  cy.get("body").then(($body) => {
    if ($body.find('[data-cy="debt-detail"]').length) cy.get('[data-cy="debt-detail"] [data-cy="dialog-close-button"]').click();
  });
  cy.get('[data-cy="debt-detail"]').should("not.exist");
  card(person).find("button").click();
  return cy.get('[data-cy="debt-detail"]');
};

describe("Money owed to and by people", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("adds money someone owes you", () => {
    openCommitments();
    cy.get('[data-cy="debt-add"]').click();
    cy.get('[data-cy="debt-add-owed"]').click();
    cy.get('[data-cy="debt-save"]').should("be.disabled");
    cy.get('[data-cy="debt-person"]').type("Amrish");
    cy.get('[data-cy="debt-amount-input"]').type("2000");
    cy.get('[data-cy="debt-reason"]').type("lent for a trip");
    cy.get('[data-cy="debt-save"]').should("not.be.disabled").click();
    cy.contains("Added").should("exist");
    debtRows().then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ person: "Amrish", normalizedPerson: "amrish", direction: "owed_to_me", amount: 2000, reason: "lent for a trip", deleted: false });
      expect(rows[0].debtKey).to.equal(`amrish|owed_to_me|2000|${todayLocal()}|`);
    });
    openDebt("Amrish").within(() => {
      cy.get('[data-cy="debt-direction"]').should("have.text", "Owes you");
      cy.get('[data-cy="debt-remaining"]').should("have.text", "₹2,000 left");
      cy.get('[data-cy="debt-paid"]').should("contain", "₹0 of ₹2,000");
    });
    cy.get('[data-cy="debts-summary"]').should("have.text", "Owed to you ₹2,000, you owe ₹0");
  });

  it("adds money you owe, in its own list", () => {
    openCommitments();
    cy.get('[data-cy="debt-add"]').click();
    cy.get('[data-cy="debt-add-owe"]').click();
    cy.get('[data-cy="debt-direction-i_owe"]').should("have.attr", "aria-checked", "true");
    cy.get('[data-cy="debt-person"]').type("Aditya");
    cy.get('[data-cy="debt-amount-input"]').type("25000");
    cy.get('[data-cy="debt-save"]').should("not.be.disabled").click();
    cy.get('[data-cy="i-owe"]').within(() => {
      card("Aditya").should("contain", "You owe").and("contain", "₹25,000");
    });
    cy.get('[data-cy="owed-to-me"]').should("not.exist");
    cy.get('[data-cy="debts-summary"]').should("have.text", "Owed to you ₹0, you owe ₹25,000");
  });

  it("records a payment as a real transaction and counts it down, then settles", () => {
    seedDebt({ id: "d1", person: "Amrish", amount: 2000 });
    openCommitments();
    openDebt("Amrish").find('[data-cy="debt-record"]').click();
    cy.get('[data-cy="debt-pay-amount"]').should("have.value", "2,000").clear().type("500");
    cy.get('[data-cy="debt-pay-confirm"]').click();
    cy.contains("Payment recorded").should("exist");
    txRows().then((rows) => {
      expect(rows).to.have.length(1);
      expect(rows[0]).to.include({ type: "income", amount: 500, category: "Reimbursement", counterParty: "Amrish", debtId: "d1" });
    });
    openDebt("Amrish").within(() => {
      cy.get('[data-cy="debt-paid"]').should("contain", "₹500 of ₹2,000");
      cy.get('[data-cy="debt-remaining"]').should("have.text", "₹1,500 left");
    });
    openDebt("Amrish").find('[data-cy="debt-record"]').click();
    cy.get('[data-cy="debt-pay-amount"]').should("have.value", "1,500");
    cy.get('[data-cy="debt-pay-confirm"]').click();
    cy.contains("Payment recorded").should("exist");
    openDebt("Amrish").within(() => {
      cy.get('[data-cy="debt-status"]').should("have.text", "Settled");
      cy.get('[data-cy="debt-remaining"]').should("have.text", "Nothing left");
      cy.get('[data-cy="debt-record"]').should("not.exist");
    });
  });

  it("records a repayment of money you owe as money out, counted as a fixed commitment", () => {
    seedDebt({ id: "d2", person: "Aditya", direction: "i_owe", amount: 25000 });
    openCommitments();
    openDebt("Aditya").find('[data-cy="debt-record"]').should("contain", "I paid").click();
    cy.get('[data-cy="debt-pay-amount"]').clear().type("10000");
    cy.get('[data-cy="debt-pay-confirm"]').click();
    cy.contains("Payment recorded").should("exist");
    txRows().then((rows) => expect(rows[0]).to.include({ type: "expense", amount: 10000, category: "EMI & Loans", counterParty: "Aditya", debtId: "d2" }));
    openDebt("Aditya").find('[data-cy="debt-remaining"]').should("have.text", "₹15,000 left");
  });

  it("counts saved payments towards a person by linking them", () => {
    seedDebt({ id: "d3", person: "Ravi Kumar", amount: 3493 });
    seedTx([
      { id: "r1", type: "income", amount: 3493, counterParty: "RAVI KUMAR" },
      { id: "r2", type: "income", amount: 40, counterParty: "Swiggy" },
      { id: "r3", type: "expense", amount: 100, counterParty: "Ravi Kumar" }, // wrong way round for money owed to you
    ]);
    openCommitments();
    openDebt("Ravi Kumar").find('[data-cy="debt-link"]').click();
    cy.get('[data-cy="link-row"]').should("have.length", 1);
    cy.get('[data-cy="link-check"]').should("have.attr", "data-state", "checked"); // both words of the name match
    cy.get('[data-cy="link-confirm"]').should("contain", "Link 1").click();
    cy.contains("1 payment linked").should("exist");
    cy.wrap(null).then(() => typedDb.transactions.get("r1")).then((t) => expect(t?.debtId).to.equal("d3"));
    openDebt("Ravi Kumar").find('[data-cy="debt-status"]').should("have.text", "Settled");
  });

  it("marks the payment that started a loan, so it stops counting as spending", () => {
    seedDebt({ id: "d4", person: "Amrish", amount: 2000 });
    seedTx([{ id: "lent", type: "expense", amount: 2000, counterParty: "AMRISH" }]);
    openCommitments();
    openDebt("Amrish").find('[data-cy="debt-link-origin"]').should("contain", "Link the payment I made").click();
    cy.get('[data-cy="link-check"]').click();
    cy.get('[data-cy="link-confirm"]').click();
    cy.contains("Payment linked").should("exist");
    debtRows().then((rows) => expect(rows[0].originTxId).to.equal("lent"));
    openDebt("Amrish").find('[data-cy="debt-link-origin"]').should("not.exist");
  });

  it("writes off what is left, and can undo it", () => {
    seedDebt({ id: "d5", person: "Amrish", amount: 2000 });
    openCommitments();
    openDebt("Amrish").find('[data-cy="debt-writeoff"]').click();
    cy.contains("Written off").should("exist");
    debtRows().then((rows) => expect(rows[0].writtenOff).to.equal(true));
    openDebt("Amrish").within(() => {
      cy.get('[data-cy="debt-status"]').should("have.text", "Written off");
      cy.get('[data-cy="debt-record"]').should("not.exist");
    });
    cy.get('[data-cy="debts-summary"]').should("have.text", "Owed to you ₹0, you owe ₹0");
    openDebt("Amrish").find('[data-cy="debt-undo-writeoff"]').click();
    cy.contains("Write-off undone").should("exist");
    openDebt("Amrish").find('[data-cy="debt-remaining"]').should("have.text", "₹2,000 left");
  });

  it("shows the record's pop-up: share repaid, direction and its actions", () => {
    seedDebt({ id: "d-ledger", person: "Amrish", amount: 2000 });
    seedTx([{ id: "pl", type: "income", amount: 1200, counterParty: "Amrish", debtId: "d-ledger" }]);
    openCommitments();
    openDebt("Amrish").within(() => {
      cy.get('[data-cy="debt-paid"]').should("contain", "60%");
      cy.get('[data-cy="debt-direction"]').should("have.text", "Owes you");
      cy.get('[data-cy="debt-delete"]').should("contain", "Delete");
      cy.get('[data-cy="debt-record"]').scrollIntoView().should("be.visible");
      cy.get('[data-cy="debt-link"]').scrollIntoView().should("be.visible");
    });
  });

  it("deletes a record but keeps the payments already saved", () => {
    seedDebt({ id: "d6", person: "Amrish", amount: 2000 });
    seedTx([{ id: "p", type: "income", amount: 500, counterParty: "Amrish", debtId: "d6" }]);
    openCommitments();
    openDebt("Amrish").find('[data-cy="debt-delete"]').click();
    cy.get('[data-cy="debt-delete-confirm"]').click();
    cy.contains("Deleted").should("exist");
    cy.get('[data-cy="debt-card"]').should("not.exist");
    debtRows().then((rows) => {
      expect(rows[0].deleted).to.equal(true);
      expect(rows[0].deletedAt).to.be.a("number");
    });
    txRows().should("have.length", 1);
  });

  it("shows money you owe in the debt overview and as open-ended", () => {
    seedDebt({ id: "d7", person: "Aditya", direction: "i_owe", amount: 25000 });
    openCommitments();
    cy.get('[data-cy="debt-overview"]').within(() => {
      cy.get('[data-cy="debt-total"]').should("have.text", "₹25,000");
      cy.get('[data-cy="debt-open-ended"]').should("contain", "Owed to Aditya");
    });
  });
});

describe("Splitting an expense", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  const openTransactions = () => {
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Transactions").click();
    cy.get('[data-cy="transaction-item"]', { timeout: 10000 }).should("exist");
  };

  it("splits the rent between friends and shows what you are left paying", () => {
    seedTx([{ id: "rent", type: "expense", amount: 16000, counterParty: "Landlord", category: "Bills & Utilities" }]);
    openTransactions();
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-split-button"]').click();
    cy.get('[data-cy="split-dialog"]').should("contain", "₹16,000");
    cy.get('[data-cy="split-person"]').eq(0).type("Ravi");
    cy.get('[data-cy="split-amount"]').eq(0).type("3493");
    cy.get('[data-cy="split-add"]').click();
    cy.get('[data-cy="split-person"]').eq(1).type("Deena");
    cy.get('[data-cy="split-amount"]').eq(1).type("3493");
    cy.get('[data-cy="split-add"]').click();
    cy.get('[data-cy="split-person"]').eq(2).type("Amrish");
    cy.get('[data-cy="split-amount"]').eq(2).type("3495");
    cy.get('[data-cy="split-others"]').should("have.text", "₹10,481");
    cy.get('[data-cy="split-yours"]').should("have.text", "₹5,519");
    cy.get('[data-cy="split-save"]').should("not.be.disabled").click();
    cy.contains("Expense split").should("exist");

    debtRows().then((rows) => {
      expect(rows).to.have.length(3);
      expect(rows.map((r) => [r.person, r.amount]).sort()).to.deep.equal([["Amrish", 3495], ["Deena", 3493], ["Ravi", 3493]]);
      rows.forEach((r) => expect(r).to.include({ direction: "owed_to_me", expenseId: "rent" }));
      expect(rows[0].reason).to.equal("Share of Landlord");
    });
    cy.get('[data-cy="transaction-shared"]').should("contain", "others owe ₹10,481");
  });

  it("can split evenly with you, and will not take more than the expense", () => {
    seedTx([{ id: "rent", type: "expense", amount: 16000, counterParty: "Landlord" }]);
    openTransactions();
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-split-button"]').click();
    cy.get('[data-cy="split-person"]').eq(0).type("Ravi");
    cy.get('[data-cy="split-add"]').click();
    cy.get('[data-cy="split-person"]').eq(1).type("Deena");
    cy.get('[data-cy="split-add"]').click();
    cy.get('[data-cy="split-person"]').eq(2).type("Amrish");
    cy.get('[data-cy="split-even"]').click();
    cy.get('[data-cy="split-amount"]').each(($el) => expect($el.val()).to.equal("4,000"));
    cy.get('[data-cy="split-yours"]').should("have.text", "₹4,000");
    cy.get('[data-cy="split-amount"]').eq(0).clear().type("20000");
    cy.get('[data-cy="split-error"]').should("contain", "more than the expense");
    cy.get('[data-cy="split-save"]').should("be.disabled");
  });

  it("will not split an expense twice past its total", () => {
    seedTx([{ id: "rent", type: "expense", amount: 16000, counterParty: "Landlord" }]);
    seedDebt({ id: "s1", person: "Ravi", amount: 12000, expenseId: "rent" });
    openTransactions();
    cy.get('[data-cy="split-dialog"]').should("not.exist");
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-split-button"]').click();
    cy.get('[data-cy="split-dialog"]').should("contain", "₹12,000 is already split off");
    cy.get('[data-cy="split-person"]').eq(0).type("Deena");
    cy.get('[data-cy="split-amount"]').eq(0).type("5000");
    cy.get('[data-cy="split-error"]').should("contain", "more than the expense"); // only 4,000 is left to split
    cy.get('[data-cy="split-amount"]').eq(0).clear().type("4000");
    cy.get('[data-cy="split-save"]').should("not.be.disabled");
  });

  it("offers a split only for expenses", () => {
    seedTx([{ id: "pay", type: "income", amount: 45000, counterParty: "Acme", category: "Salary" }]);
    openTransactions();
    cy.get('[data-cy="transaction-open"]').first().click();
    cy.get('[data-cy="transaction-split-button"]').should("not.exist");
  });
});

describe("Net figures with shared expenses", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
    actAsPremium();
  });

  const rent = () =>
    seedTx([
      { id: "rent", type: "expense", amount: 16000, counterParty: "Landlord", category: "Bills & Utilities" },
      { id: "sal", type: "income", amount: 45000, counterParty: "Acme", category: "Salary" },
      { id: "p1", type: "income", amount: 3493, counterParty: "Ravi", debtId: "s1" },
      { id: "p2", type: "income", amount: 3493, counterParty: "Deena", debtId: "s2" },
    ])
      .then(() => seedDebt({ id: "s1", person: "Ravi", amount: 3493, expenseId: "rent", date: todayLocal() }))
      .then(() => seedDebt({ id: "s2", person: "Deena", amount: 3493, expenseId: "rent", date: todayLocal() }))
      .then(() => seedDebt({ id: "s3", person: "Amrish", amount: 3495, expenseId: "rent", date: todayLocal() }));

  it("shows spending after shared expenses on the Analytics tab, leaving the bank totals alone", () => {
    rent();
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Analytics").click();
    cy.get('[data-cy="shared-card"]', { timeout: 10000 }).within(() => {
      cy.get('[data-cy="shared-net-spending"]').should("have.text", "₹5,519"); // 16,000 less 10,481 owed by three friends
      cy.get('[data-cy="shared-net-income"]').should("have.text", "₹45,000"); // two repayments are not income
      cy.get('[data-cy="shared-row"]').should("have.length", 1).and("contain", "Landlord").and("contain", "₹6,986 back").and("contain", "your share ₹5,519");
    });
  });

  it("is absent when nothing was shared", () => {
    seedTx([{ id: "e", type: "expense", amount: 500, counterParty: "Swiggy" }]);
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).contains("Analytics").click();
    cy.contains("Budget vs actual", { timeout: 10000 }).should("exist");
    cy.get('[data-cy="shared-card"]').should("not.exist");
  });

  it("the analytics worker adds who owes what and the net month for the assistant", () => {
    rent();
    seedDebt({ id: "iowe", person: "Aditya", direction: "i_owe", amount: 25000 });
    cy.visit("/");
    type Cache = {
      data: {
        owed?: { owedToMe: { total: number; people: { person: string; remaining: number }[] }; iOwe: { total: number } };
        currentMonth: { netView?: { netSpending: number; othersShare: number; netIncome: number; shared: { title: string; yourNet: number }[] } };
      };
    };
    const poll = (tries: number): Cypress.Chainable<Cache | undefined> =>
      cy
        .wrap(null)
        .then(() => typedDb.analyticsCache.get(`fin_${user.email}`))
        .then((entry) => {
          const found = entry as unknown as Cache | undefined;
          // The run started by logging in may still save its result, which knows none of these rows.
          if ((found?.data?.owed?.owedToMe.total && found.data.owed.iOwe.total) || tries <= 0) return cy.wrap(found);
          return cy.wait(500).then(() => poll(tries - 1));
        });
    poll(40).then((entry) => {
      const d = entry?.data;
      expect(d?.owed, "owed").to.not.equal(undefined);
      expect(d!.owed!.owedToMe.total).to.equal(3495); // Amrish has not paid
      expect(d!.owed!.owedToMe.people).to.deep.equal([{ person: "Amrish", remaining: 3495 }]);
      expect(d!.owed!.iOwe.total).to.equal(25000);
      expect(d!.currentMonth.netView).to.include({ netSpending: 5519, othersShare: 10481, netIncome: 45000 });
      expect(d!.currentMonth.netView!.shared[0]).to.include({ title: "Landlord", yourNet: 5519 });
    });
  });
});

describe("Money owed: what the assistant is told", () => {
  const withFinance = (extra: Record<string, unknown>, month: Record<string, unknown> = {}) =>
    ({ finance: { ...financeAnalytics, currentMonth: { ...financeAnalytics.currentMonth, ...month }, ...extra } }) as unknown as AnalyticsInput;

  it("states who owes what and the month after shared costs", () => {
    const ctx = buildDomainContext(
      "finance",
      withFinance(
        { owed: { owedToMe: { total: 5495, people: [{ person: "Amrish", remaining: 3495 }, { person: "Ravi", remaining: 2000 }] }, iOwe: { total: 25000, people: [{ person: "Aditya", remaining: 25000 }] } } },
        {
          netView: {
            grossExpense: 16000, othersShare: 10481, lentOut: 0, netSpending: 5519, repaymentsReceived: 6986, borrowedIn: 0, netIncome: 45000,
            shared: [{ title: "Landlord", amount: 16000, othersShare: 10481, received: 6986, yourNet: 5519 }],
          },
        },
      ),
      1000,
    );
    expect(ctx.text).to.contain("Money owed to you: 5495 (Amrish 3495, Ravi 2000)");
    expect(ctx.text).to.contain("Money you owe people: 25000 (Aditya 25000)");
    expect(ctx.text).to.contain("After shared expenses and money only passed along: your spending 5519 of 16000 paid out (others owe 10481 on shared costs); your income 45000 of 51986 received");
    expect(ctx.text).to.contain("Shared: Landlord 16000 paid, others owe 10481 (6986 back), your net 5519");
  });

  it("says nothing about it when nothing is owed or shared", () => {
    const ctx = buildDomainContext("finance", { finance: financeAnalytics } as unknown as AnalyticsInput, 1000);
    expect(ctx.text).not.to.contain("Money owed");
    expect(ctx.text).not.to.contain("Money you owe");
    expect(ctx.text).not.to.contain("After shared expenses");
  });
});
