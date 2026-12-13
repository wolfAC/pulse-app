// The calculator's raw-transaction feed, and that it agrees with the assistant's quick answers.
import { typedDb } from "../../src/db/dexie";
import { runCalc } from "../../src/features/ai/calc/execute";
import { dayOf } from "../../src/features/ai/calc/period";
import { buildCalcRows, calcWindowStart, toCalcRow } from "../../src/features/ai/calc/rows";
import type { CalcRow } from "../../src/features/ai/calc/spec";
import { assistantReplies, visitAssistant, waitForAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";

const tx = (over: Partial<Parameters<typeof toCalcRow>[0]> & { deleted?: boolean; context?: "work" | "personal" } = {}) => ({
  transactionDate: "2026-12-02T00:00:00.000Z",
  amount: 450,
  type: "expense" as const,
  category: "Food & Dining",
  counterParty: "Swiggy",
  ...over,
});

describe("Calc rows: building the feed", () => {
  it("keeps only the fields the calculator needs", () => {
    const row = toCalcRow({ ...tx(), note: "private note", account: "1234" } as never);
    expect(row).to.deep.equal({ date: "2026-12-02", amount: 450, type: "expense", category: "Food & Dining", merchant: "Swiggy" });
  });

  it("reads the written day, whatever the time zone", () => {
    expect(dayOf("2026-12-02T00:00:00.000Z")).to.equal("2026-12-02");
    expect(dayOf("2026-12-02T23:59:59+05:30")).to.equal("2026-12-02");
    expect(dayOf("2026-12-02")).to.equal("2026-12-02");
    expect(dayOf("garbage")).to.equal(null);
  });

  it("skips rows it can't use, and deleted ones", () => {
    const rows = buildCalcRows([
      tx(),
      tx({ transactionDate: "" }),
      tx({ transactionDate: "nope" }),
      tx({ amount: Number.NaN }),
      tx({ type: "transfer" as never }),
      tx({ deleted: true }),
    ]);
    expect(rows).to.have.length(1);
  });

  it("falls back to Other for a missing category and drops a blank merchant", () => {
    expect(toCalcRow(tx({ category: "", counterParty: "  " }))).to.deep.equal({ date: "2026-12-02", amount: 450, type: "expense", category: "Other" });
  });

  it("filters by work or personal when asked, treating a missing context as personal", () => {
    const list = [tx({ context: "work" }), tx({ context: "personal" }), tx()];
    expect(buildCalcRows(list)).to.have.length(3);
    expect(buildCalcRows(list, "work")).to.have.length(1);
    expect(buildCalcRows(list, "personal")).to.have.length(2);
  });

  it("looks back 24 whole months", () => {
    expect(calcWindowStart(new Date(2026, 11, 13))).to.equal("2024-12-01");
    expect(calcWindowStart(new Date(2027, 0, 31))).to.equal("2025-01-01");
    expect(calcWindowStart(new Date(2026, 11, 13), 6)).to.equal("2026-06-01");
  });
});

describe("Calc rows: agreeing with the quick answers", () => {
  const testUser = { email: "calc-rows@example.com", name: "Calc Rows", pin: "123456" };
  const pad = (n: number) => String(n).padStart(2, "0");
  const monthKey = (back: number) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - back, 10);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-10`;
  };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  // Written the way the app writes them (UTC midnight of the chosen day). The repository itself
  // can't be imported here (its "@/" imports don't resolve in the Cypress bundler), so rows go in and
  // come out through Dexie, and the builder under test does the rest.
  let counter = 0;
  const seed = (back: number, type: "income" | "expense", amount: number, category = "Food & Dining") => {
    counter += 1;
    const now = Date.now();
    return typedDb.transactions.add({
      id: `calc-rows-${counter}`,
      userEmail: testUser.email,
      type,
      amount,
      category,
      transactionDate: new Date(monthKey(back)).toISOString(),
      counterParty: "Shop",
      source: "manual",
      context: "personal",
      createdAt: now,
      updatedAt: now,
      syncStatus: "pending",
      deleted: false,
      syncVersion: 1,
    } as never);
  };

  const numbers = (text: string) => (text.match(/\d[\d,]*/g) ?? []).map((n) => Number(n.replace(/,/g, "")));

  it("gives the same totals as the monthly figures the quick answers use", () => {
    cy.wrap(null)
      .then(async () => {
        await seed(0, "expense", 1200);
        await seed(0, "expense", 800, "Transportation");
        await seed(0, "income", 50000, "Salary");
        await seed(1, "expense", 5000);
        await seed(1, "expense", 2500, "Shopping");
        await seed(1, "income", 40000, "Salary");
        await seed(3, "expense", 700);
      })
      .then(() => {
        visitAssistant("", { engine: false });
        cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
        waitForAnalytics(testUser.email);
      });

    // Rows exactly as the app builds them (through the repository and the same builder).
    let rows: CalcRow[] = [];
    cy.wrap(null)
      .then(async () => {
        const since = calcWindowStart(new Date());
        rows = buildCalcRows(await typedDb.transactions.where("userEmail").equals(testUser.email).filter((t) => !t.deleted && t.transactionDate >= since).toArray());
      })
      .then(() => expect(rows).to.have.length(7));

    const ask = (q: string) => {
      cy.get('[data-cy="assistant-input"]').clear().type(`${q}{enter}`);
      return assistantReplies().last().should("have.attr", "data-cy-source", "shortcut").invoke("text");
    };
    const calc = (spec: Parameters<typeof runCalc>[0]) => {
      const r = runCalc(spec, rows, { today: new Date() });
      if (!r.ok) throw new Error(r.message);
      return Math.round(r.value);
    };

    ask("How much did I spend this month?").then((t) => expect(numbers(t)).to.include(calc({ op: "sum", measure: "expense", period: "this_month" })));
    ask("How much did I spend last month?").then((t) => expect(numbers(t)).to.include(calc({ op: "sum", measure: "expense", period: "last_month" })));
    ask("What was my income last month?").then((t) => expect(numbers(t)).to.include(calc({ op: "sum", measure: "income", period: "last_month" })));
    ask("What is my income this month?").then((t) => expect(numbers(t)).to.include(calc({ op: "sum", measure: "income", period: "this_month" })));
  });
});
