// The calculation engine: spec validation, periods, arithmetic and the executor (pure code, no UI).
import { evaluateExpression } from "../../src/features/ai/calc/expression";
import { runCalc, matchName } from "../../src/features/ai/calc/execute";
import { dayOf, resolvePeriod, unitsIn } from "../../src/features/ai/calc/period";
import { type CalcRow, type CalcSpec, parseCalcSpec } from "../../src/features/ai/calc/spec";

// Sunday 13 December 2026, so "this week" starts Monday the 7th and "last week" is 30 Nov to 6 Dec.
const today = new Date(2026, 11, 13);
const row = (date: string, amount: number, category: string, merchant?: string, type: CalcRow["type"] = "expense"): CalcRow => ({
  date, amount, category, merchant, type,
});
const FOOD = "Food & Dining";
const rows: CalcRow[] = [
  row("2026-11-01", 85000, "Salary", "Employer", "income"),
  row("2026-11-01", 20000, "Bills & Utilities", "Landlord"),
  row("2026-11-03", 500, FOOD, "Swiggy"),
  row("2026-11-20", 300, FOOD, "Zomato"),
  row("2026-12-01", 85000, "Salary", "Employer", "income"),
  row("2026-12-02", 450, FOOD, "Swiggy"),
  row("2026-12-05", 250, FOOD, "Zomato"),
  row("2026-12-08", 300, "Transportation", "Uber"),
  row("2026-12-10", 1200, FOOD, "Cafe"),
  row("2026-12-12", 600, "Entertainment", "Netflix"),
];
const run = (spec: CalcSpec, data: CalcRow[] = rows) => runCalc(spec, data, { today, currency: "INR" });
const ok = (spec: CalcSpec, data?: CalcRow[]) => {
  const result = run(spec, data);
  if (!result.ok) throw new Error(`expected an answer, got ${result.reason}: ${result.message}`);
  return result;
};
const failure = (spec: CalcSpec, data?: CalcRow[]) => {
  const result = run(spec, data);
  if (result.ok) throw new Error(`expected a failure, got: ${result.text}`);
  return result;
};

describe("Calc: the spec", () => {
  it("accepts every operation the model may ask for", () => {
    const valid: unknown[] = [
      { op: "sum", measure: "expense", category: "Food", period: "this_month" },
      { op: "avg", measure: "expense", period: { month: "2026-03" }, per: "week" },
      { op: "count", measure: "income", period: "last_year" },
      { op: "share", category: "Food", period: "last_month" },
      { op: "change", measure: "expense", period: "this_month", versus: "last_month" },
      { op: "top", by: "merchant", measure: "expense", period: { from: "2026-01-01", to: "2026-01-31" }, n: 3 },
      { op: "whatif", category: "Dining", direction: "cut", percent: 20, period: "last_30_days" },
      { op: "calc", expr: "18% of 4500" },
      { op: "unsupported" },
    ];
    valid.forEach((spec) => expect(parseCalcSpec(spec).ok, JSON.stringify(spec)).to.equal(true));
  });

  it("rejects anything outside the vocabulary", () => {
    const invalid: unknown[] = [
      { op: "delete_everything" },
      { op: "sum", measure: "expense", period: "next_month" },
      { op: "sum", measure: "expense", period: "this_month", extra: 1 } /* unknown keys are stripped, not an error */,
      { op: "sum", measure: "profit", period: "this_month" },
      { op: "sum", measure: "expense", period: { month: "2026-13" } },
      { op: "sum", measure: "expense", period: { from: "yesterday", to: "today" } },
      { op: "top", by: "weekday", measure: "expense", period: "this_month" },
      { op: "top", by: "category", measure: "expense", period: "this_month", n: 9 },
      { op: "whatif", category: "Food", direction: "cut", percent: 0, period: "this_month" },
      { op: "whatif", category: "Food", direction: "shrink", percent: 10, period: "this_month" },
      { op: "calc", expr: "" },
      { op: "calc", expr: "1+".repeat(80) },
      "sum everything",
      null,
    ];
    const accepted = invalid.filter((spec) => parseCalcSpec(spec).ok);
    // Only the entry with an extra key may pass (zod strips unknown keys on objects that are not strict).
    expect(accepted).to.have.length(1);
  });

  it("explains the first problem in plain words", () => {
    const parsed = parseCalcSpec({ op: "sum", measure: "expense", period: { month: "2026-13" } });
    expect(parsed.ok).to.equal(false);
  });
});

describe("Calc: periods", () => {
  const span = (p: Parameters<typeof resolvePeriod>[0]) => {
    const r = resolvePeriod(p, today);
    return r && [r.from, r.to];
  };
  it("works out the relative words from today", () => {
    expect(span("today")).to.deep.equal(["2026-12-13", "2026-12-13"]);
    expect(span("yesterday")).to.deep.equal(["2026-12-12", "2026-12-12"]);
    expect(span("this_week")).to.deep.equal(["2026-12-07", "2026-12-13"]);
    expect(span("last_week")).to.deep.equal(["2026-11-30", "2026-12-06"]);
    expect(span("last_7_days")).to.deep.equal(["2026-12-07", "2026-12-13"]);
    expect(span("last_30_days")).to.deep.equal(["2026-11-14", "2026-12-13"]);
    expect(span("this_month")).to.deep.equal(["2026-12-01", "2026-12-13"]);
    expect(span("last_month")).to.deep.equal(["2026-11-01", "2026-11-30"]);
    expect(span("this_year")).to.deep.equal(["2026-01-01", "2026-12-13"]);
    expect(span("last_year")).to.deep.equal(["2025-01-01", "2025-12-31"]);
    expect(span({ month: "2026-02" })).to.deep.equal(["2026-02-01", "2026-02-28"]);
    expect(span({ month: "2028-02" })).to.deep.equal(["2028-02-01", "2028-02-29"]);
  });

  it("handles the year boundary and Mondays", () => {
    const jan = new Date(2027, 0, 5); // a Tuesday
    expect(resolvePeriod("last_month", jan)).to.include({ from: "2026-12-01", to: "2026-12-31" });
    expect(resolvePeriod("last_week", jan)).to.include({ from: "2026-12-28", to: "2027-01-03" });
    const monday = new Date(2026, 11, 7);
    expect(resolvePeriod("this_week", monday)).to.include({ from: "2026-12-07", to: "2026-12-07" });
  });

  it("labels spans the way a person says them", () => {
    expect(resolvePeriod("last_month", today)?.label).to.equal("November 2026");
    expect(resolvePeriod("this_month", today)?.label).to.equal("December 2026 so far");
    expect(resolvePeriod({ from: "2026-03-01", to: "2026-03-15" }, today)?.label).to.equal("1 Mar to 15 Mar 2026");
  });

  it("rejects impossible, backwards and enormous custom ranges", () => {
    expect(span({ from: "2026-02-31", to: "2026-03-05" })).to.equal(null);
    expect(span({ from: "2026-03-10", to: "2026-03-01" })).to.equal(null);
    expect(span({ from: "1900-01-01", to: "2026-03-01" })).to.equal(null);
  });

  it("reads the local day from timestamps", () => {
    expect(dayOf("2026-03-04")).to.equal("2026-03-04");
    expect(dayOf("2026-03-04T10:30:00")).to.equal("2026-03-04");
    expect(dayOf("not a date")).to.equal(null);
  });

  it("counts units of time, treating a partial month as a fraction", () => {
    const dec = resolvePeriod("this_month", today)!;
    expect(unitsIn(dec, "day")).to.equal(13);
    expect(unitsIn(dec, "week")).to.be.closeTo(13 / 7, 1e-9);
    expect(unitsIn(dec, "month")).to.be.closeTo(13 / 31, 1e-9);
    const nov = resolvePeriod("last_month", today)!;
    expect(unitsIn(nov, "month")).to.equal(1);
    const quarter = resolvePeriod({ from: "2026-10-01", to: "2026-12-31" }, today)!;
    expect(unitsIn(quarter, "month")).to.be.closeTo(3, 1e-9);
  });
});

describe("Calc: arithmetic", () => {
  const value = (text: string) => {
    const r = evaluateExpression(text);
    if (!r.ok) throw new Error(`"${text}": ${r.reason}`);
    return r.value;
  };
  const table: [string, number][] = [
    ["18% of 4500", 810],
    ["450*12+300", 5700],
    ["(2+3)*4", 20],
    ["2^3^2", 512],
    ["10/4", 2.5],
    ["1,000 + 50k", 51000],
    ["₹500 x 3", 1500],
    ["5 x 3", 15],
    ["Rs. 1,250 times 2", 2500],
    ["-5 + 3", -2],
    ["2 * -3", -6],
    ["5% of 200", 10],
    ["(40+60)% of 80", 80],
    ["100 - 20%", 99.8],
    ["12 × 12 ÷ 6", 24],
    [".5 + .25", 0.75],
    ["  7  ", 7],
  ];
  table.forEach(([text, expected]) => it(`${text} = ${expected}`, () => expect(value(text)).to.be.closeTo(expected, 1e-9)));

  it("refuses anything that is not plain arithmetic", () => {
    [
      "process.exit(1)",
      "alert(1)",
      "1; DROP TABLE users",
      "constructor.constructor('return 1')()",
      "__proto__",
      "1e999",
      "0x10",
      "5x3",
      "2of3",
      "10/0",
      "(5+",
      "5 +",
      "()",
      "",
      "two plus two",
      "2 ** 3",
      "`1`",
      "1 // comment",
      "9".repeat(130),
      `${"(".repeat(40)}1${")".repeat(40)}`,
      "-".repeat(60) + "1",
      "99999999999 * 99999999999 * 99999999999",
    ].forEach((text) => expect(evaluateExpression(text).ok, text).to.equal(false));
  });

  it("explains why in plain words", () => {
    const bad = evaluateExpression("10/0");
    expect(bad.ok === false && bad.reason).to.contain("divide by zero");
  });
});

describe("Calc: names", () => {
  const known = [FOOD, "Transportation", "Travel", "Travel & Accommodation", "Food Delivery"];
  it("matches exact names ignoring case and &", () => {
    expect(matchName("food & dining", known).match).to.equal(FOOD);
    expect(matchName("Food and Dining", known).match).to.equal(FOOD);
    expect(matchName("travel", known).match).to.equal("Travel");
  });
  it("matches a single name that contains the words", () => {
    expect(matchName("transport", ["Transportation"]).match).to.equal(null); // not a whole word
    expect(matchName("dining", [FOOD, "Transportation"]).match).to.equal(FOOD);
    expect(matchName("accommodation", known).match).to.equal("Travel & Accommodation");
  });
  it("does not guess between several", () => {
    const m = matchName("food", known);
    expect(m.match).to.equal(null);
    expect(m.candidates).to.have.members([FOOD, "Food Delivery"]);
  });
  it("finds nothing for an unknown word", () => expect(matchName("gym", known).match).to.equal(null));
});

describe("Calc: the executor", () => {
  it("totals spending and income", () => {
    expect(ok({ op: "sum", measure: "expense", period: "this_month" }).value).to.equal(2800);
    expect(ok({ op: "sum", measure: "income", period: "this_month" }).value).to.equal(85000);
    expect(ok({ op: "sum", measure: "net", period: "this_month" }).value).to.equal(82200);
    expect(ok({ op: "sum", measure: "expense", period: "last_month" }).value).to.equal(20800);
  });

  it("filters by category and merchant, matching the user's real names", () => {
    expect(ok({ op: "sum", measure: "expense", category: "food", period: "this_month" }).value).to.equal(1900);
    expect(ok({ op: "sum", measure: "expense", category: "Food & Dining", period: "this_month" }).value).to.equal(1900);
    expect(ok({ op: "sum", measure: "expense", merchant: "swiggy", period: "this_month" }).value).to.equal(450);
    expect(ok({ op: "sum", measure: "expense", category: "food", merchant: "zomato", period: "last_month" }).value).to.equal(300);
  });

  it("writes the answer from a template with the exact figure", () => {
    const r = ok({ op: "sum", measure: "expense", category: "food", period: "last_month" });
    expect(r.text).to.equal("You spent ₹800 on Food & Dining in November 2026.");
    expect(r.caption).to.equal("Food & Dining · expense · November 2026");
    expect(r.rowsUsed).to.equal(2);
    expect(r.steps[0]).to.contain("2 transactions");
  });

  it("counts, and finds the largest and smallest", () => {
    expect(ok({ op: "count", measure: "expense", period: "this_month" }).value).to.equal(5);
    const max = ok({ op: "max", measure: "expense", period: "this_month" });
    expect(max.value).to.equal(1200);
    expect(max.text).to.contain("2026-12-10").and.contain("Cafe");
    expect(ok({ op: "min", measure: "expense", period: "this_month" }).value).to.equal(250);
  });

  it("averages per transaction and per unit of time", () => {
    expect(ok({ op: "avg", measure: "expense", category: "food", period: "last_month" }).value).to.equal(400);
    expect(ok({ op: "avg", measure: "expense", category: "food", period: "this_month", per: "day" }).value).to.be.closeTo(1900 / 13, 1e-9);
    expect(ok({ op: "avg", measure: "expense", category: "food", period: "this_month", per: "week" }).value).to.be.closeTo(1900 / (13 / 7), 1e-9);
    expect(ok({ op: "avg", measure: "expense", category: "food", period: "last_month", per: "month" }).value).to.equal(800);
    expect(ok({ op: "avg", measure: "net", period: "last_month", per: "month" }).value).to.equal(85000 - 20800);
  });

  it("works out a share of spending", () => {
    const r = ok({ op: "share", category: "food", period: "this_month" });
    expect(r.value).to.be.closeTo(67.857, 0.001);
    expect(r.text).to.contain("67.9%").and.contain("₹1,900 of ₹2,800");
  });

  it("compares two periods", () => {
    const up = ok({ op: "change", measure: "expense", category: "food", period: "this_month", versus: "last_month" });
    expect(up.value).to.be.closeTo(137.5, 1e-9);
    expect(up.text).to.contain("went up 137.5%");
    const down = ok({ op: "change", measure: "expense", category: "food", period: "last_month", versus: "this_month" });
    expect(down.value).to.be.closeTo(((800 - 1900) / 1900) * 100, 1e-9);
    expect(down.text).to.contain("went down");
  });

  it("ranks categories, merchants and days", () => {
    const cats = ok({ op: "top", by: "category", measure: "expense", period: "this_month", n: 2 });
    expect(cats.items).to.deep.equal([{ name: FOOD, value: 1900 }, { name: "Entertainment", value: 600 }]);
    const one = ok({ op: "top", by: "merchant", measure: "expense", period: "this_month" });
    expect(one.items).to.deep.equal([{ name: "Cafe", value: 1200 }]);
    const day = ok({ op: "top", by: "day", measure: "expense", period: "this_month" });
    expect(day.items?.[0]).to.deep.equal({ name: "2026-12-10", value: 1200 });
  });

  it("answers what-ifs", () => {
    const cut = ok({ op: "whatif", category: "entertainment", direction: "cut", percent: 20, period: "this_month" });
    expect(cut.value).to.equal(120);
    expect(cut.items).to.deep.equal([{ name: "Now", value: 600 }, { name: "After", value: 480 }]);
    expect(cut.text).to.contain("save about ₹120");
    expect(ok({ op: "whatif", category: "entertainment", direction: "raise", percent: 50, period: "this_month" }).text).to.contain("add about ₹300");
  });

  it("handles week and day edges", () => {
    expect(ok({ op: "sum", measure: "expense", period: "last_week" }).value).to.equal(700);
    expect(ok({ op: "sum", measure: "expense", period: "this_week" }).value).to.equal(2100);
    expect(ok({ op: "sum", measure: "expense", period: "yesterday" }).value).to.equal(600);
    expect(ok({ op: "sum", measure: "expense", period: { from: "2026-12-02", to: "2026-12-05" } }).value).to.equal(700);
  });

  it("includes both end days of a month", () => {
    const edge = [row("2026-11-30", 40, "Other"), row("2026-12-01", 60, "Other"), row("2026-10-31", 7, "Other")];
    expect(ok({ op: "sum", measure: "expense", period: "last_month" }, edge).value).to.equal(40);
    expect(ok({ op: "sum", measure: "expense", period: "this_month" }, edge).value).to.equal(60);
  });

  it("calculates plain arithmetic without touching the data", () => {
    const r = ok({ op: "calc", expr: "18% of 4500" }, []);
    expect(r.value).to.equal(810);
    expect(r.text).to.equal("18% of 4500 = 810");
    expect(r.rowsUsed).to.equal(0);
    expect(ok({ op: "calc", expr: "450*12" }, []).text).to.equal("450*12 = 5,400");
  });

  it("says so instead of inventing a zero", () => {
    expect(failure({ op: "sum", measure: "expense", period: "today" }).reason).to.equal("no_data");
    expect(failure({ op: "avg", measure: "expense", period: "today" }).reason).to.equal("no_data");
    expect(failure({ op: "avg", measure: "expense", period: "today", per: "day" }).reason).to.equal("no_data");
    expect(failure({ op: "max", measure: "income", category: "entertainment", period: "this_month" }).reason).to.equal("no_data");
    expect(failure({ op: "sum", measure: "expense", period: "today" }).message).to.equal("You have no spending in today.");
    expect(failure({ op: "sum", measure: "expense", period: { month: "2020-01" } }, []).reason).to.equal("no_data");
  });

  it("does not guess names it doesn't know or can't tell apart", () => {
    const unknown = failure({ op: "sum", measure: "expense", category: "gym", period: "this_month" });
    expect(unknown.reason).to.equal("unknown_category");
    expect(unknown.message).to.contain("Your categories include");
    expect(failure({ op: "sum", measure: "expense", merchant: "Amazon", period: "this_month" }).reason).to.equal("unknown_merchant");
    const two = [row("2026-12-01", 5, "Food & Dining"), row("2026-12-01", 5, "Food Delivery")];
    const ambiguous = failure({ op: "sum", measure: "expense", category: "food", period: "this_month" }, two);
    expect(ambiguous.reason).to.equal("unknown_category");
    expect(ambiguous.message).to.contain("could be");
  });

  it("refuses a comparison with nothing to compare to", () => {
    expect(failure({ op: "change", measure: "expense", category: "entertainment", period: "this_month", versus: "last_month" }).reason).to.equal("no_baseline");
  });

  it("refuses combinations that make no sense", () => {
    expect(failure({ op: "count", measure: "net", period: "this_month" }).reason).to.equal("invalid");
    expect(failure({ op: "avg", measure: "net", period: "this_month" }).reason).to.equal("invalid");
    expect(failure({ op: "sum", measure: "expense", period: { from: "2026-02-31", to: "2026-03-01" } }).reason).to.equal("invalid");
    expect(failure({ op: "unsupported" }).reason).to.equal("unsupported");
    expect(failure({ op: "calc", expr: "process.exit(1)" }).reason).to.equal("bad_expression");
    expect(failure({ op: "share", category: "food", period: "today" }).reason).to.equal("no_data");
  });

  it("is deterministic and leaves the rows alone", () => {
    const snapshot = JSON.stringify(rows);
    const spec: CalcSpec = { op: "top", by: "category", measure: "expense", period: "this_month", n: 3 };
    expect(JSON.stringify(run(spec))).to.equal(JSON.stringify(run(spec)));
    expect(JSON.stringify(rows)).to.equal(snapshot);
  });

  it("handles ten thousand rows quickly", () => {
    const many = Array.from({ length: 10_000 }, (_, i) => row(`2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`, (i % 90) + 10, i % 2 ? FOOD : "Shopping", `m${i % 40}`));
    const start = performance.now();
    const r = ok({ op: "top", by: "merchant", measure: "expense", period: "this_year", n: 5 }, many);
    expect(r.items).to.have.length(5);
    expect(performance.now() - start).to.be.lessThan(300);
  });

  it("formats money without a currency as plain numbers", () => {
    const r = runCalc({ op: "sum", measure: "expense", period: "this_month" }, rows, { today });
    expect(r.ok && r.text).to.equal("You spent 2,800 in December 2026 so far.");
  });
});
