import {
  buildSchedule,
  computeEmi,
  dueDateOf,
  instalmentDate,
  loanIsFinished,
  loanProgress,
  loanTotals,
  parseLooseDay,
  parseSchedule,
  quickLoanFields,
  round2,
  shiftMonths,
  validateTerms,
  type LoanShape,
  type LoanTerms,
} from "../../src/features/finance/utils/loan";
import { linkCandidates, loanWords, type LinkableTx } from "../../src/features/finance/utils/loan-link";

const terms = (principal: number, annualRatePct: number, tenureMonths: number, rateType: LoanTerms["rateType"] = "reducing"): LoanTerms => ({
  principal,
  annualRatePct,
  tenureMonths,
  rateType,
});

const shape = (t: LoanTerms, firstEmiDate = "2026-01-10", emiAmount = computeEmi(t)): LoanShape => ({ ...t, emiAmount, firstEmiDate });

describe("loan maths: EMI", () => {
  it("matches the standard reducing-balance formula (values worked out independently)", () => {
    expect(computeEmi(terms(500000, 9, 60))).to.equal(10379.18);
    expect(computeEmi(terms(100000, 12, 12))).to.equal(8884.88);
    expect(computeEmi(terms(1200000, 8.5, 240))).to.equal(10413.88);
  });

  it("splits an interest-free loan evenly", () => {
    expect(computeEmi(terms(120000, 0, 12))).to.equal(10000);
  });

  it("charges flat-rate interest on the full amount for the whole tenure", () => {
    // 1,00,000 at 10% flat for 2 years: interest 20,000, total 1,20,000, EMI 5,000
    expect(computeEmi(terms(100000, 10, 24, "flat"))).to.equal(5000);
    const totals = loanTotals(terms(100000, 10, 24, "flat"));
    expect(totals.totalInterest).to.equal(20000);
    expect(totals.totalPayable).to.equal(120000);
  });

  it("rejects terms that make no sense, and returns nothing rather than a wrong EMI", () => {
    expect(validateTerms(terms(0, 9, 12))).to.be.a("string");
    expect(validateTerms(terms(1000, -1, 12))).to.be.a("string");
    expect(validateTerms(terms(1000, 70, 12))).to.be.a("string");
    expect(validateTerms(terms(1000, 9, 0))).to.be.a("string");
    expect(validateTerms(terms(1000, 9, 12.5))).to.be.a("string");
    expect(validateTerms(terms(1000, 9, 12))).to.equal(null);
    expect(computeEmi(terms(0, 9, 12))).to.equal(0);
  });
});

describe("loan maths: totals and schedule", () => {
  it("gives total payable and total interest for a reducing loan", () => {
    const t = loanTotals(terms(500000, 9, 60), undefined, "2026-01-10");
    expect(t.emi).to.equal(10379.18);
    // 60 EMIs of 10,379.18 is 6,22,750.80; the last instalment settles the rounding, so the total is within a few paise of it
    expect(Math.abs(t.totalPayable - 622750.8)).to.be.lessThan(1);
    expect(t.totalInterest).to.equal(round2(t.totalPayable - 500000));
    expect(t.endDate).to.equal("2030-12-10"); // the 60th instalment of a loan that starts in January 2026
  });

  it("schedules every instalment, repays exactly the principal, and ends at zero", () => {
    [terms(500000, 9, 60), terms(100000, 12, 12), terms(1200000, 8.5, 240), terms(120000, 0, 12), terms(100000, 10, 24, "flat"), terms(75000, 14.25, 18)].forEach((t) => {
      const rows = buildSchedule(shape(t));
      expect(rows, JSON.stringify(t)).to.have.length(t.tenureMonths);
      expect(rows[rows.length - 1].balance).to.equal(0);
      const principalSum = round2(rows.reduce((s, r) => s + r.principal, 0));
      expect(principalSum, `principal for ${JSON.stringify(t)}`).to.equal(t.principal);
      rows.forEach((r) => expect(round2(r.principal + r.interest)).to.equal(r.payment));
      // Balance never goes up
      rows.forEach((r, i) => i && expect(r.balance).to.be.at.most(rows[i - 1].balance));
    });
  });

  it("puts more interest in early instalments of a reducing loan", () => {
    const rows = buildSchedule(shape(terms(500000, 9, 60)));
    expect(rows[0].interest).to.equal(3750); // 5,00,000 x 0.75%
    expect(rows[0].principal).to.equal(round2(10379.18 - 3750));
    expect(rows[0].interest).to.be.greaterThan(rows[59].interest);
  });

  it("follows the EMI the user entered instead of the formula's", () => {
    const calc = loanTotals(terms(100000, 12, 12));
    const mine = loanTotals(terms(100000, 12, 12), 8900);
    expect(mine.emi).to.equal(8900);
    expect(mine.totalPayable).to.not.equal(calc.totalPayable);
    const rows = buildSchedule(shape(terms(100000, 12, 12), "2026-01-10", 8900));
    expect(rows[rows.length - 1].balance).to.equal(0);
  });

  it("dates each instalment on the same day of the month, even through short months", () => {
    expect(dueDateOf("2026-01-10", 0)).to.equal("2026-01-10");
    expect(dueDateOf("2026-01-10", 12)).to.equal("2027-01-10");
    expect(dueDateOf("2026-01-31", 1)).to.equal("2026-02-28");
    expect(dueDateOf("2026-01-31", 2)).to.equal("2026-03-31");
    expect(dueDateOf("2026-01-31", 23)).to.equal("2027-12-31");
  });
});

describe("loan maths: progress", () => {
  const loan = shape(terms(100000, 12, 12), "2026-01-10"); // EMI 8,884.88

  it("starts at nothing paid", () => {
    const p = loanProgress(loan, { count: 0, amount: 0 });
    expect(p.percentDone).to.equal(0);
    expect(p.paidCount).to.equal(0);
    expect(p.remainingInstalments).to.equal(12);
    expect(p.remainingAmount).to.equal(p.totalPayable);
    expect(p.outstandingPrincipal).to.equal(100000);
    expect(p.nextEmiDate).to.equal("2026-01-10");
    expect(p.payoffDate).to.equal("2026-12-10");
    expect(p.closed).to.equal(false);
  });

  it("tracks what is done and what is left after some EMIs", () => {
    const emi = 8884.88;
    const p = loanProgress(loan, { count: 3, amount: round2(emi * 3) });
    expect(p.paidCount).to.equal(3);
    expect(p.paidAmount).to.equal(26654.64);
    expect(p.percentDone).to.equal(25); // 26,654.64 of about 1,06,618.56
    expect(p.remainingInstalments).to.equal(9);
    expect(round2(p.paidAmount + p.remainingAmount)).to.equal(p.totalPayable);
    expect(p.nextEmiDate).to.equal("2026-04-10");
    expect(p.interestPaid).to.be.greaterThan(0);
    expect(round2(p.principalRepaid + p.outstandingPrincipal)).to.equal(100000);
    expect(p.extraPaid).to.equal(0);
  });

  it("is closed, with nothing left, after the last EMI", () => {
    const sched = buildSchedule(loan);
    const total = round2(sched.reduce((s, r) => s + r.payment, 0));
    const p = loanProgress(loan, { count: 12, amount: total });
    expect(p.closed).to.equal(true);
    expect(p.percentDone).to.equal(100);
    expect(p.remainingAmount).to.equal(0);
    expect(p.outstandingPrincipal).to.equal(0);
    expect(p.nextEmiDate).to.equal(undefined);
  });

  it("notes money paid beyond the schedule (a part-prepayment) and lowers what is left", () => {
    const emi = 8884.88;
    const plain = loanProgress(loan, { count: 2, amount: round2(emi * 2) });
    const prepaid = loanProgress(loan, { count: 2, amount: round2(emi * 2) + 10000 });
    expect(prepaid.extraPaid).to.equal(10000);
    expect(prepaid.remainingAmount).to.equal(round2(plain.remainingAmount - 10000));
    expect(prepaid.outstandingPrincipal).to.equal(round2(plain.outstandingPrincipal - 10000));
  });

  it("never goes past 100% or below zero when more is paid than the plan", () => {
    const p = loanProgress(loan, { count: 40, amount: 999999 });
    expect(p.paidCount).to.equal(12);
    expect(p.percentDone).to.equal(100);
    expect(p.remainingAmount).to.equal(0);
  });
});

describe("loan maths: quick entry (EMI and months left)", () => {
  const quickShape = (f: ReturnType<typeof quickLoanFields>): LoanShape => ({
    principal: f.principal,
    annualRatePct: 0,
    tenureMonths: f.tenureMonths,
    rateType: "reducing",
    emiAmount: f.emiAmount,
    firstEmiDate: f.firstEmiDate,
    mode: "quick",
    priorPaidCount: f.priorPaidCount,
    priorPaidAmount: f.priorPaidAmount,
    customSchedule: f.customSchedule,
    emiDay: f.emiDay,
  });

  it("turns '3,600 a month, 4 left' into a loan with nothing paid and no invented interest", () => {
    const f = quickLoanFields({ emi: 3600, left: 4, nextEmiDate: "2027-01-05" });
    expect(f).to.include({ principal: 14400, tenureMonths: 4, emiAmount: 3600, firstEmiDate: "2027-01-05", priorPaidCount: 0, priorPaidAmount: 0, emiDay: 5 });
    const p = loanProgress(quickShape(f), { count: 0, amount: 0 });
    expect(p.totalPayable).to.equal(14400);
    expect(p.totalInterest).to.equal(0);
    expect(p.remainingAmount).to.equal(14400);
    expect(p.remainingInstalments).to.equal(4);
    expect(p.nextEmiDate).to.equal("2027-01-05");
    expect(p.payoffDate).to.equal("2027-04-05");
  });

  it("shifts the first date back so the next instalment falls where the user said", () => {
    const f = quickLoanFields({ emi: 3600, left: 4, paid: 2, nextEmiDate: "2027-01-05" });
    expect(f).to.include({ tenureMonths: 6, firstEmiDate: "2026-11-05", priorPaidCount: 2, priorPaidAmount: 7200, principal: 21600 });
    expect(dueDateOf(f.firstEmiDate, 2, f.emiDay)).to.equal("2027-01-05");
    const p = loanProgress(quickShape(f), { count: 0, amount: 0 });
    expect(p).to.include({ paidCount: 2, paidAmount: 7200, remainingInstalments: 4, remainingAmount: 14400, percentDone: 33, nextEmiDate: "2027-01-05" });
  });

  it("keeps a 31st-of-the-month EMI on the 31st even when shifted back through February", () => {
    const f = quickLoanFields({ emi: 1000, left: 3, paid: 1, nextEmiDate: "2027-03-31" });
    expect(f.firstEmiDate).to.equal("2027-02-28"); // the first date alone can't say 31
    expect(f.emiDay).to.equal(31);
    expect(instalmentDate(f, 1)).to.equal("2027-03-31");
    expect(instalmentDate(f, 2)).to.equal("2027-04-30");
    expect(instalmentDate(f, 3)).to.equal("2027-05-31");
    const p = loanProgress(quickShape(f), { count: 0, amount: 0 });
    expect(p.nextEmiDate).to.equal("2027-03-31");
    expect(p.payoffDate).to.equal("2027-05-31");
  });

  it("adds payments recorded here to the ones paid before, and closes at the end", () => {
    const f = quickLoanFields({ emi: 3600, left: 4, paid: 2, nextEmiDate: "2027-01-05" });
    const one = loanProgress(quickShape(f), { count: 1, amount: 3600 });
    expect(one).to.include({ paidCount: 3, paidAmount: 10800, remainingAmount: 10800, remainingInstalments: 3, closed: false });
    const all = loanProgress(quickShape(f), { count: 4, amount: 14400 });
    expect(all).to.include({ paidCount: 6, remainingAmount: 0, remainingInstalments: 0, closed: true });
    expect(all.percentDone).to.equal(100);
  });

  it("knows when the instalments recorded cover the loan", () => {
    expect(loanIsFinished({ tenureMonths: 6, priorPaidCount: 2 }, 3)).to.equal(false);
    expect(loanIsFinished({ tenureMonths: 6, priorPaidCount: 2 }, 4)).to.equal(true);
    expect(loanIsFinished({ tenureMonths: 6 }, 6)).to.equal(true);
    // an irregular schedule counts only the instalments that are still to come
    expect(loanIsFinished({ tenureMonths: 5, priorPaidCount: 2, customSchedule: [{ date: "2027-01-05", amount: 1 }, { date: "2027-02-05", amount: 1 }] }, 1)).to.equal(false);
    expect(loanIsFinished({ tenureMonths: 5, priorPaidCount: 2, customSchedule: [{ date: "2027-01-05", amount: 1 }, { date: "2027-02-05", amount: 1 }] }, 2)).to.equal(true);
  });
});

describe("loan maths: irregular schedules", () => {
  const text = "5 Jan 2027  5,520.77\n5 Feb 2027  5,520.77\n5 Mar 2027  4,062.72";

  it("reads dates and amounts in the usual layouts", () => {
    expect(parseSchedule(text)).to.deep.equal({
      entries: [
        { date: "2027-01-05", amount: 5520.77 },
        { date: "2027-02-05", amount: 5520.77 },
        { date: "2027-03-05", amount: 4062.72 },
      ],
      errors: [],
    });
    const mixed = parseSchedule("2027-04-05, 4062.63\n05/05/2027 ₹4,062.63\n05-06-27 Rs. 3,368.8\n\n5 July 2027 1874.42");
    expect(mixed.errors).to.deep.equal([]);
    expect(mixed.entries.map((e) => e.date)).to.deep.equal(["2027-04-05", "2027-05-05", "2027-06-05", "2027-07-05"]);
    expect(mixed.entries.map((e) => e.amount)).to.deep.equal([4062.63, 4062.63, 3368.8, 1874.42]);
  });

  it("sorts by date and says which lines it could not read", () => {
    const r = parseSchedule("5 Mar 2027 100\nnot a line\n5 Jan 2027 200\n31 Feb 2027 300\n5 Feb 2027");
    expect(r.entries).to.deep.equal([
      { date: "2027-01-05", amount: 200 },
      { date: "2027-03-05", amount: 100 },
    ]);
    expect(r.errors.map((e) => e.line)).to.deep.equal([2, 4, 5]);
  });

  it("reads single days", () => {
    expect(parseLooseDay("5 Jan 2027")).to.equal("2027-01-05");
    expect(parseLooseDay("05/01/2027")).to.equal("2027-01-05");
    expect(parseLooseDay("2027-1-5")).to.equal("2027-01-05");
    expect(parseLooseDay("29 Feb 2027")).to.equal(null);
    expect(parseLooseDay("32/01/2027")).to.equal(null);
    expect(parseLooseDay("hello")).to.equal(null);
  });

  it("builds the loan from the schedule: total is what is listed, tenure includes what was already paid", () => {
    const { entries } = parseSchedule(text);
    const f = quickLoanFields({ emi: 0, left: 0, paid: 4, nextEmiDate: "2027-01-05", schedule: entries });
    expect(f).to.include({ principal: 15104.26, tenureMonths: 7, emiAmount: 5520.77, firstEmiDate: "2027-01-05", priorPaidCount: 4, emiDay: 5 });
    expect(f.customSchedule).to.have.length(3);
    const rows = buildSchedule({ ...f, annualRatePct: 0, rateType: "reducing" });
    expect(rows.map((r) => r.payment)).to.deep.equal([5520.77, 5520.77, 4062.72]);
    expect(rows.map((r) => r.date)).to.deep.equal(["2027-01-05", "2027-02-05", "2027-03-05"]);
    expect(rows[2].balance).to.equal(0);
  });

  it("tracks progress through the schedule, ignoring what was paid before it", () => {
    const { entries } = parseSchedule(text);
    const f = quickLoanFields({ emi: 0, left: 0, paid: 4, nextEmiDate: "2027-01-05", schedule: entries });
    const loan: LoanShape = { ...f, annualRatePct: 0, rateType: "reducing", mode: "quick" };
    const start = loanProgress(loan, { count: 0, amount: 0 });
    expect(start).to.include({ paidCount: 4, remainingInstalments: 3, remainingAmount: 15104.26, nextEmiDate: "2027-01-05", payoffDate: "2027-03-05", closed: false, scheduledPaid: 0 });
    const one = loanProgress(loan, { count: 1, amount: 5520.77 });
    expect(one).to.include({ paidCount: 5, remainingInstalments: 2, remainingAmount: 9583.49, nextEmiDate: "2027-02-05", scheduledPaid: 1 });
    const done = loanProgress(loan, { count: 3, amount: 15104.26 });
    expect(done).to.include({ closed: true, remainingAmount: 0, remainingInstalments: 0, percentDone: 100 });
  });
});

describe("loan maths: finding payments to link", () => {
  const now = new Date(2026, 11, 15);
  const tx = (over: Partial<LinkableTx> & { id: string }): LinkableTx => ({ type: "expense", amount: 2332, category: "Other", transactionDate: "2026-10-05T00:00:00.000Z", ...over });

  it("takes the distinctive words of a loan's name and lender", () => {
    expect(loanWords({ title: "Slice", lender: undefined })).to.deep.equal(["slice"]);
    expect(loanWords({ title: "Car loan", lender: "HDFC Bank" })).to.deep.equal(["hdfc"]);
    expect(loanWords({ title: "Personal loan", lender: "KreditBee" })).to.deep.equal(["kreditbee"]);
    expect(loanWords({ title: "Home Loan EMI" })).to.deep.equal([]);
  });

  it("suggests unlinked expenses that mention the loan, best first, and nothing else", () => {
    const loan = { title: "Slice", emiAmount: 2332 };
    const rows = [
      tx({ id: "a", counterParty: "Slice", amount: 2332, category: "EMI & Loans" }),
      tx({ id: "b", counterParty: "UPI/DR/123/SLICE/payment", amount: 2000 }),
      tx({ id: "c", counterParty: "Swiggy", amount: 2332, category: "EMI & Loans" }), // right amount, wrong payee
      tx({ id: "d", counterParty: "Slice", loanId: "other" }), // already linked
      tx({ id: "e", counterParty: "Slice", type: "income" }),
      tx({ id: "f", counterParty: "Slice", deleted: true }),
      tx({ id: "g", counterParty: "Slice", transactionDate: "2025-10-05T00:00:00.000Z" }), // over a year ago
      tx({ id: "h", note: "paid slice emi", amount: 2332 }),
    ];
    const got = linkCandidates(loan, rows, now);
    expect(got.map((c) => c.tx.id)).to.deep.equal(["a", "h", "b"]);
    expect(got[0].reasons.join(" ")).to.contain("slice");
    expect(got[0].reasons.join(" ")).to.contain("close to the EMI");
  });

  it("falls back to the amount and category when the loan has no distinctive name", () => {
    const loan = { title: "Car loan", emiAmount: 12000 };
    const got = linkCandidates(loan, [
      tx({ id: "a", counterParty: "HDFC", amount: 12000, category: "EMI & Loans" }),
      tx({ id: "b", counterParty: "HDFC", amount: 12000, category: "Other" }),
      tx({ id: "c", counterParty: "HDFC", amount: 500, category: "EMI & Loans" }),
    ], now);
    expect(got.map((c) => c.tx.id)).to.deep.equal(["a"]);
  });

  it("matches a name written without spaces", () => {
    const got = linkCandidates({ title: "Money View", lender: "MoneyView", emiAmount: 5520 }, [tx({ id: "a", counterParty: "MONEYVIEW LOANS", amount: 5520.77 })], now);
    expect(got.map((c) => c.tx.id)).to.deep.equal(["a"]);
  });

  it("steps whole months, keeping the day where it can", () => {
    expect(shiftMonths("2027-01-05", -2)).to.equal("2026-11-05");
    expect(shiftMonths("2027-03-31", -1)).to.equal("2027-02-28");
    expect(shiftMonths("2027-03-31", -1, 31)).to.equal("2027-02-28");
    expect(shiftMonths("2027-11-15", 3)).to.equal("2028-02-15");
  });
});
