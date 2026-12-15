import {
  adjustBalance,
  buildOutlook,
  everydayPerDay,
  expandEvents,
  forecastLoan,
  inferIncome,
  monthlyEquivalent,
  type ForecastLoan,
  type ForecastRecurring,
  type ForecastTx,
} from "../../src/features/finance/utils/forecast";
import type { LoanShape } from "../../src/features/finance/utils/loan";

const TODAY = "2026-12-14";

const rec = (over: Partial<ForecastRecurring> & { id: string; title: string }): ForecastRecurring => ({
  type: "expense",
  amount: 1000,
  frequency: "monthly",
  nextDueDate: "2026-12-15",
  isActive: true,
  deleted: false,
  ...over,
});

const loan = (over: Partial<ForecastLoan> & { id: string }): ForecastLoan => ({
  title: over.id,
  left: 10,
  remainingAmount: 100000,
  closed: false,
  ...over,
});

const tx = (over: Partial<ForecastTx>): ForecastTx => ({ type: "expense", amount: 100, transactionDate: "2026-11-10T00:00:00.000Z", ...over });

describe("forecast: events", () => {
  it("turns a monthly amount into its monthly equivalent", () => {
    expect(monthlyEquivalent(10000, "monthly")).to.equal(10000);
    expect(monthlyEquivalent(910, "weekly")).to.equal(3943.33);
    expect(monthlyEquivalent(460, "weekly")).to.equal(1993.33);
    expect(monthlyEquivalent(1000, "biweekly")).to.equal(2166.67);
    expect(monthlyEquivalent(12000, "yearly")).to.equal(1000);
    expect(monthlyEquivalent(100, "daily")).to.equal(3041.67);
  });

  it("lists each due date up to the end of the forecast", () => {
    const { events } = expandEvents([rec({ id: "a", title: "Rent" })], [], TODAY, "2027-03-14");
    expect(events.map((e) => e.date)).to.deep.equal(["2026-12-15", "2027-01-15", "2027-02-15"]);
    expect(events.every((e) => e.amount === 1000 && e.kind === "payment")).to.equal(true);
  });

  it("stops a loan's payments when its instalments run out", () => {
    const { events } = expandEvents([rec({ id: "a", title: "Car EMI", loanId: "L1" })], [loan({ id: "L1", left: 2 })], TODAY, "2027-12-14");
    expect(events.map((e) => e.date)).to.deep.equal(["2026-12-15", "2027-01-15"]);
  });

  it("stops at an end date, and skips closed loans and inactive or deleted items", () => {
    const items = [
      rec({ id: "a", title: "Ends", endDate: "2027-01-31" }),
      rec({ id: "b", title: "Closed loan EMI", loanId: "L2" }),
      rec({ id: "c", title: "Paused", isActive: false }),
      rec({ id: "d", title: "Gone", deleted: true }),
    ];
    const { events } = expandEvents(items, [loan({ id: "L2", closed: true })], TODAY, "2027-12-14");
    expect(events.map((e) => [e.title, e.date])).to.deep.equal([["Ends", "2026-12-15"], ["Ends", "2027-01-15"]]);
  });

  it("counts everything overdue as due today, one instalment each", () => {
    const { events } = expandEvents([rec({ id: "a", title: "Late EMI", nextDueDate: "2026-10-14", anchorDay: 14 })], [], TODAY, "2027-01-20");
    expect(events.map((e) => e.date)).to.deep.equal([TODAY, TODAY, TODAY, "2027-01-14"]);
  });

  it("keeps a payment due on the 31st on the 31st", () => {
    const { events } = expandEvents([rec({ id: "a", title: "End of month", nextDueDate: "2026-12-31", anchorDay: 31 })], [], TODAY, "2027-04-30");
    expect(events.map((e) => e.date)).to.deep.equal(["2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });

  it("follows an irregular schedule's own dates and amounts", () => {
    const l = loan({ id: "L3", entries: [{ date: "2026-12-20", amount: 5520.77 }, { date: "2027-01-20", amount: 4062.72 }, { date: "2027-02-20", amount: 1874.42 }] });
    const item = rec({ id: "a", title: "Moneyview EMI", loanId: "L3", nextDueDate: "2026-12-20", amount: 5520.77 });
    const { events } = expandEvents([item], [l], TODAY, "2027-02-01");
    expect(events.map((e) => [e.date, e.amount])).to.deep.equal([["2026-12-20", 5520.77], ["2027-01-20", 4062.72]]);
  });

  it("flags a loan payment with no end date as open-ended, but not an ordinary recurring bill", () => {
    const items = [
      rec({ id: "w", title: "Weekly loan", frequency: "weekly", amount: 910, category: "EMI & Loans", nextDueDate: "2026-12-18" }),
      rec({ id: "n", title: "Netflix", amount: 199, category: "Entertainment" }),
    ];
    const { openEnded } = expandEvents(items, [], TODAY, "2027-03-14");
    expect(openEnded).to.deep.equal(["Weekly loan"]);
  });
});

describe("forecast: estimating income and everyday spending", () => {
  const salary = (iso: string, amount = 45000) => tx({ type: "income", category: "Salary", amount, transactionDate: iso });

  it("finds a regular salary from three months", () => {
    const got = inferIncome([salary("2026-09-02T00:00:00.000Z"), salary("2026-10-02T00:00:00.000Z"), salary("2026-11-02T00:00:00.000Z")], TODAY);
    expect(got).to.deep.equal({ amount: 45000, day: 2, months: 3, basis: "salary" });
  });

  it("needs two similar months, and ignores one that is far off", () => {
    expect(inferIncome([salary("2026-11-02T00:00:00.000Z")], TODAY)).to.equal(null);
    const got = inferIncome([salary("2026-09-02T00:00:00.000Z"), salary("2026-10-02T00:00:00.000Z", 10000), salary("2026-11-02T00:00:00.000Z")], TODAY);
    expect(got).to.include({ amount: 45000, months: 2 });
    expect(inferIncome([salary("2026-09-02T00:00:00.000Z", 45000), salary("2026-10-02T00:00:00.000Z", 20000)], TODAY)).to.equal(null);
  });

  it("does not count money people paid back as income, or income from long ago", () => {
    const repay = (iso: string) => tx({ type: "income", amount: 45000, transactionDate: iso, debtId: "d1" });
    expect(inferIncome([repay("2026-10-02T00:00:00.000Z"), repay("2026-11-02T00:00:00.000Z")], TODAY)).to.equal(null);
    expect(inferIncome([salary("2026-02-02T00:00:00.000Z"), salary("2026-03-02T00:00:00.000Z")], TODAY)).to.equal(null);
  });

  it("falls back to any income when nothing is called salary", () => {
    const pay = (iso: string) => tx({ type: "income", category: "Freelance", amount: 30000, transactionDate: iso });
    expect(inferIncome([pay("2026-10-20T00:00:00.000Z"), pay("2026-11-20T00:00:00.000Z")], TODAY)).to.deep.equal({ amount: 30000, day: 20, months: 2, basis: "income" });
  });

  it("works out a day's everyday spending, leaving out EMIs, recurring payments and debt payments", () => {
    const rows = [
      tx({ amount: 7500, transactionDate: "2026-10-01T00:00:00.000Z", category: "Food & Dining" }),
      tx({ amount: 10000, category: "EMI & Loans" }),
      tx({ amount: 5000, loanId: "L1" }),
      tx({ amount: 3000, recurringId: "r1" }),
      tx({ amount: 2000, debtId: "d1" }),
      tx({ amount: 99999, type: "income" }),
      tx({ amount: 4000, deleted: true }),
    ];
    // 1 Oct to 14 Dec is 75 days
    expect(everydayPerDay(rows, TODAY)).to.deep.equal({ perDay: 100, days: 75 });
  });

  it("only looks at the last 90 days, and gives no estimate under two weeks of history", () => {
    const old = tx({ amount: 99999, transactionDate: "2026-01-01T00:00:00.000Z" });
    const recent = tx({ amount: 9100, transactionDate: "2026-09-15T00:00:00.000Z" });
    expect(everydayPerDay([old, recent], TODAY)).to.deep.equal({ perDay: 100, days: 91 });
    expect(everydayPerDay([tx({ amount: 500, transactionDate: "2026-12-05T00:00:00.000Z" })], TODAY)).to.equal(null);
    expect(everydayPerDay([], TODAY)).to.equal(null);
  });
});

describe("forecast: the outlook", () => {
  // A made-up situation: a 10,000 EMI due tomorrow with 5,275.60 in the bank, salary on the 2nd, rent on the 1st.
  const items = [
    rec({ id: "emi", title: "Loan A EMI", amount: 10000, nextDueDate: "2026-12-15", anchorDay: 15, loanId: "A", category: "EMI & Loans" }),
    rec({ id: "salary", title: "Salary", type: "income", amount: 45000, nextDueDate: "2027-01-02", anchorDay: 2 }),
    rec({ id: "rent", title: "Rent", amount: 5519, nextDueDate: "2027-01-01", anchorDay: 1 }),
  ];
  const loans = [loan({ id: "A", title: "Loan A", left: 10, remainingAmount: 100000, payoffDate: "2027-09-15" })];
  const base = { today: TODAY, horizonMonths: 3, startingBalance: 5275.6, recurring: items, loans, transactions: [] as ForecastTx[] };

  it("warns about the first day the balance goes below zero, and what caused it", () => {
    const o = buildOutlook(base);
    expect(o.firstShortfall).to.deep.equal({ date: "2026-12-15", balanceAfter: -4724.4, shortBy: 4724.4, cause: "Loan A EMI", causeAmount: 10000 });
    expect(o.lowestBalance).to.deep.equal({ date: "2027-01-01", balance: -10243.4 }); // rent lands before the salary
  });

  it("rolls the days up into months", () => {
    const o = buildOutlook(base);
    expect(o.until).to.equal("2027-03-14");
    expect(o.months.map((m) => m.month)).to.deep.equal(["2026-12", "2027-01", "2027-02", "2027-03"]);
    const [dec, jan, feb, mar] = o.months;
    expect(dec).to.include({ income: 0, committed: 10000, days: 18, leftPerDay: null, endBalance: -4724.4 });
    expect(jan).to.include({ income: 45000, committed: 15519, net: 29481, days: 31, leftPerDay: 951 });
    expect(feb).to.include({ income: 45000, committed: 15519, days: 28, leftPerDay: 1052.89 });
    // the forecast ends on 14 March, before that month's EMI on the 15th
    expect(mar).to.include({ income: 45000, committed: 5519, days: 14, leftPerDay: 2820.07 });
    expect(jan.endBalance).to.equal(round(-4724.4 - 5519 + 45000 - 10000));
  });

  it("says nothing about shortfalls without a balance", () => {
    const o = buildOutlook({ ...base, startingBalance: null });
    expect(o.firstShortfall).to.equal(null);
    expect(o.lowestBalance).to.equal(null);
    expect(o.months.every((m) => m.endBalance === null)).to.equal(true);
    expect(o.assumptions.join(" ")).to.contain("No bank balance is set");
  });

  it("finds no shortfall when the balance covers everything", () => {
    const o = buildOutlook({ ...base, startingBalance: 40000 });
    expect(o.firstShortfall).to.equal(null);
    expect(o.lowestBalance?.balance).to.be.greaterThan(0);
  });

  it("puts two overdue instalments on today, and flags the shortfall today", () => {
    const late = items.map((i) => (i.id === "emi" ? { ...i, nextDueDate: "2026-11-15" } : i));
    const o = buildOutlook({ ...base, recurring: late });
    expect(o.firstShortfall).to.include({ date: TODAY, cause: "Loan A EMI" });
    expect(o.months[0].committed).to.equal(20000); // November's and December's
  });

  it("stops a loan when its instalments are used up", () => {
    const o = buildOutlook({ ...base, loans: [loan({ id: "A", title: "Loan A", left: 2, remainingAmount: 20000 })] });
    const emiMonths = o.events.filter((e) => e.title === "Loan A EMI").map((e) => e.date);
    expect(emiMonths).to.deep.equal(["2026-12-15", "2027-01-15"]);
  });

  it("uses an estimated salary when none is set up, and says so", () => {
    const history = [
      tx({ type: "income", category: "Salary", amount: 45000, transactionDate: "2026-09-02T00:00:00.000Z" }),
      tx({ type: "income", category: "Salary", amount: 45000, transactionDate: "2026-10-02T00:00:00.000Z" }),
      tx({ type: "income", category: "Salary", amount: 45000, transactionDate: "2026-11-02T00:00:00.000Z" }),
    ];
    const o = buildOutlook({ ...base, recurring: items.filter((i) => i.id !== "salary"), transactions: history });
    expect(o.income).to.deep.equal({ monthly: 45000, source: "estimated", day: 2 });
    expect(o.events.filter((e) => e.title === "Estimated income").map((e) => e.date)).to.deep.equal(["2027-01-02", "2027-02-02", "2027-03-02"]);
    expect(o.assumptions.join(" ")).to.contain("estimated from your last 3 months of salary");
  });

  it("says income is left out when there is none to go on", () => {
    const o = buildOutlook({ ...base, recurring: items.filter((i) => i.id !== "salary") });
    expect(o.income.source).to.equal("none");
    expect(o.months.every((m) => m.income === 0)).to.equal(true);
    expect(o.assumptions.join(" ")).to.contain("No income is included");
  });

  it("takes off a day of everyday spending from tomorrow on", () => {
    const history = [tx({ amount: 7500, transactionDate: "2026-10-01T00:00:00.000Z" })];
    const o = buildOutlook({ ...base, transactions: history });
    expect(o.everydayPerDay).to.equal(100);
    expect(o.months[0].everyday).to.equal(1700); // 15 to 31 December, 17 days
    expect(o.months[1].everyday).to.equal(3100);
    expect(o.months[1].net).to.equal(45000 - 15519 - 3100);
  });
});

describe("forecast: debts and the debt-free date", () => {
  const items = [
    rec({ id: "a", title: "Loan A EMI", amount: 10000, nextDueDate: "2026-12-15", loanId: "A" }),
    rec({ id: "b", title: "Loan B EMI", amount: 3600, nextDueDate: "2027-01-05", loanId: "B" }),
    rec({ id: "w", title: "Weekly loan", amount: 910, frequency: "weekly", nextDueDate: "2026-12-18", category: "EMI & Loans" }),
    rec({ id: "n", title: "Netflix", amount: 199, nextDueDate: "2026-12-20", category: "Entertainment" }),
  ];
  const loans = [
    loan({ id: "A", title: "Loan A", left: 10, remainingAmount: 100000, payoffDate: "2027-09-15" }),
    loan({ id: "B", title: "Loan B", left: 4, remainingAmount: 14400, payoffDate: "2027-04-05" }),
    loan({ id: "C", title: "Old loan", left: 0, remainingAmount: 0, closed: true, payoffDate: "2026-06-01" }),
  ];

  it("adds up what is left, what goes out each month, and when the last dated debt ends", () => {
    const o = buildOutlook({ today: TODAY, horizonMonths: 12, startingBalance: null, recurring: items, loans, transactions: [] });
    expect(o.debt.totalLeft).to.equal(114400);
    expect(o.debt.debtFreeDate).to.equal("2027-09-15");
    // 10,000 + 3,600 + 910 a week + 199 Netflix
    expect(o.debt.monthlyCommitments).to.equal(round(10000 + 3600 + 3943.33 + 199));
    expect(o.debt.items.map((i) => i.title)).to.deep.equal(["Loan A", "Loan B", "Weekly loan"]);
    expect(o.debt.items[0]).to.include({ remaining: 100000, endDate: "2027-09-15", monthly: 10000 });
  });

  it("lists debts that have no end date instead of guessing one", () => {
    const o = buildOutlook({ today: TODAY, horizonMonths: 6, startingBalance: null, recurring: items, loans, transactions: [] });
    expect(o.debt.openEnded).to.deep.equal(["Weekly loan"]);
  });

  it("includes money owed to people with no schedule as open-ended", () => {
    const o = buildOutlook({ today: TODAY, horizonMonths: 6, startingBalance: null, recurring: items, loans, owedByMe: [{ person: "Aditya", remaining: 25000 }, { person: "Settled", remaining: 0 }], transactions: [] });
    expect(o.debt.totalLeft).to.equal(139400);
    expect(o.debt.openEnded).to.include("Owed to Aditya");
    expect(o.debt.openEnded).not.to.include("Owed to Settled");
    expect(o.debt.debtFreeDate).to.equal("2027-09-15");
  });

  it("has no debt-free date when there is no debt", () => {
    const o = buildOutlook({ today: TODAY, horizonMonths: 6, startingBalance: null, recurring: [items[3]], loans: [], transactions: [] });
    expect(o.debt).to.include({ totalLeft: 0, debtFreeDate: null });
    expect(o.debt.openEnded).to.deep.equal([]);
  });
});

describe("forecast: a balance typed in earlier", () => {
  const day = (d: string) => `${d}T00:00:00.000Z`;

  it("applies what was recorded since the balance was set, and nothing before or after", () => {
    const rows = [
      tx({ amount: 300, transactionDate: day("2026-12-12") }),
      tx({ type: "income", amount: 1000, transactionDate: day("2026-12-13") }),
      tx({ amount: 99, transactionDate: day("2026-12-10") }), // on the day: already in the balance
      tx({ amount: 77, transactionDate: day("2026-12-15") }), // not happened yet
      tx({ amount: 55, transactionDate: day("2026-12-12"), deleted: true }),
    ];
    expect(adjustBalance(5000, "2026-12-10", rows, TODAY)).to.deep.equal({ balance: 5700, applied: 2 });
    expect(adjustBalance(5000, "2026-12-14", rows, TODAY)).to.deep.equal({ balance: 5000, applied: 0 });
    expect(adjustBalance(5000, null, rows, TODAY)).to.deep.equal({ balance: 5000, applied: 0 });
    expect(adjustBalance(null, "2026-12-10", rows, TODAY)).to.deep.equal({ balance: null, applied: 0 });
  });

  it("starts the forecast from the adjusted balance and says so", () => {
    const o = buildOutlook({
      today: TODAY,
      horizonMonths: 1,
      startingBalance: 5275.6,
      balanceAsOf: "2026-12-12",
      recurring: [rec({ id: "emi", title: "Loan A EMI", amount: 5000, nextDueDate: "2026-12-15" })],
      loans: [],
      transactions: [tx({ amount: 275.6, transactionDate: day("2026-12-13") })],
    });
    expect(o.months[0].endBalance).to.equal(0);
    expect(o.firstShortfall).to.equal(null);
    expect(o.assumptions.join(" ")).to.contain("adjusted for 1 payment recorded since");
  });
});

describe("forecast: loans as the forecast sees them", () => {
  const terms: LoanShape = { principal: 100000, annualRatePct: 12, tenureMonths: 12, rateType: "reducing", emiAmount: 8884.88, firstEmiDate: "2026-10-10" };

  it("takes the instalments left and the amount left from the loan's progress", () => {
    const l = forecastLoan({ ...terms, id: "L", title: "Car" }, { count: 3, amount: 26654.64 });
    expect(l).to.include({ id: "L", title: "Car", left: 9, closed: false, payoffDate: "2027-09-10" });
    expect(l.remainingAmount).to.be.within(79000, 80000);
    expect(l.entries).to.equal(undefined);
  });

  it("hands over only the schedule entries still to come", () => {
    const customSchedule = [{ date: "2027-01-05", amount: 5520.77 }, { date: "2027-02-05", amount: 4062.72 }, { date: "2027-03-05", amount: 1874.42 }];
    const l = forecastLoan({ ...terms, mode: "quick", customSchedule, tenureMonths: 3, id: "M", title: "Moneyview" }, { count: 1, amount: 5520.77 });
    expect(l.entries).to.deep.equal(customSchedule.slice(1));
    expect(l).to.include({ left: 2, closed: false });
    expect(forecastLoan({ ...terms, mode: "quick", customSchedule, tenureMonths: 3, id: "M", title: "Moneyview" }, { count: 3, amount: 11457.91 }).closed).to.equal(true);
  });
});

function round(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
