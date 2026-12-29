import { buildOutlook } from "../../src/features/finance/utils/forecast";
import { assessRisk, type RiskInput } from "../../src/features/finance/utils/risk";
import { clearIDB, createAndLoginUser } from "../support/constants";

const user = { email: "risk-test@example.com", name: "Risk Tester", pin: "123456" };
const TODAY = "2026-12-15";

const outlookWith = (over: Partial<Parameters<typeof buildOutlook>[0]> = {}) =>
  buildOutlook({ today: TODAY, horizonMonths: 3, startingBalance: 50000, recurring: [], loans: [], transactions: [], ...over });

const recurring = (id: string, type: "income" | "expense", amount: number) => ({
  id, title: id, type, amount, frequency: "monthly" as const, nextDueDate: "2027-01-01", isActive: true,
});

const input = (over: Partial<RiskInput> = {}): RiskInput => ({ outlook: outlookWith(), balanceKnown: true, budgets: [], savings: [], today: TODAY, ...over });

describe("finance risk: scoring", () => {
  it("has no checks and a zero score when there is nothing to judge", () => {
    const r = assessRisk(input({ balanceKnown: false }));
    expect(r.checks).to.have.length(0);
    expect(r.score).to.equal(0);
    expect(r.level).to.equal("low");
  });

  it("flags a cash shortfall as high", () => {
    const outlook = outlookWith({ startingBalance: 1000, recurring: [recurring("Rent", "expense", 20000)] });
    const r = assessRisk(input({ outlook }));
    expect(r.checks.find((c) => c.id === "cash")?.level).to.equal("high");
    expect(r.level).to.equal("high");
  });

  it("skips the cash check without a saved balance", () => {
    const r = assessRisk(input({ balanceKnown: false, outlook: outlookWith({ startingBalance: null }) }));
    expect(r.checks.find((c) => c.id === "cash")).to.equal(undefined);
  });

  it("grades fixed payments against income", () => {
    const at = (rent: number) =>
      assessRisk(input({ outlook: outlookWith({ recurring: [recurring("Salary", "income", 100000), recurring("Rent", "expense", rent)] }) })).checks.find((c) => c.id === "burden")?.level;
    expect(at(20000)).to.equal("low");
    expect(at(40000)).to.equal("medium");
    expect(at(60000)).to.equal("high");
  });

  it("grades budgets by how many are over", () => {
    const level = (budgets: { category: string; limit: number; spent: number }[]) => assessRisk(input({ budgets })).checks.find((c) => c.id === "budgets")?.level;
    expect(level([{ category: "Food", limit: 1000, spent: 100 }])).to.equal("low");
    expect(level([{ category: "Food", limit: 1000, spent: 900 }, { category: "Fun", limit: 1000, spent: 100 }])).to.equal("low");
    expect(level([{ category: "Food", limit: 1000, spent: 1200 }, { category: "Fun", limit: 1000, spent: 100 }])).to.equal("medium");
    expect(level([{ category: "Food", limit: 1000, spent: 1200 }, { category: "Fun", limit: 1000, spent: 1500 }])).to.equal("high");
  });

  it("flags savings goals past their deadline or close and under half funded", () => {
    const level = (g: { deadline: string; currentAmount: number }) => assessRisk(input({ savings: [{ title: "Trip", targetAmount: 1000, ...g }] })).checks.find((c) => c.id === "savings")?.level;
    expect(level({ deadline: "2026-11-01", currentAmount: 100 })).to.equal("high");
    expect(level({ deadline: "2027-01-05", currentAmount: 100 })).to.equal("medium");
    expect(level({ deadline: "2027-01-05", currentAmount: 800 })).to.equal("low");
    expect(level({ deadline: "2027-09-01", currentAmount: 0 })).to.equal("low");
  });
});

describe("finance risk: tab", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(user);
  });

  it("shows risk on the Analytics tab, with no separate Risk tab", () => {
    cy.visit("/finance");
    cy.get('[data-cy="page-tabs"]', { timeout: 15000 }).within(() => {
      cy.contains("Risk").should("not.exist");
      cy.contains("Analytics").click();
    });
    cy.get('[data-cy="risk-section"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="risk-empty"]').should("exist");
    cy.get('[data-cy="finance-add-button"]').should("contain", "Add expense");
  });
});
