// The calculator's question set: 60 questions with the spec each should become. The checks that always
// run keep the set honest. Measuring a real model is on request (it needs a model file; see below).
//
//   CALC_EVAL_PROMPTS=<out.jsonl>    writes the prompts, for `llm::tests::run_prompt_file` in src-tauri
//                                    (set PULSE_EVAL_GRAMMAR to the grammar written to CALC_EVAL_GRAMMAR)
//   CALC_EVAL_REPLIES=<in.jsonl>     scores the replies it wrote; CALC_EVAL_REPORT=<out.txt> gets the report
import { calcGrammar } from "../../src/features/ai/calc/grammar";
import { buildInterpretMessages, parseInterpretReply, vetSpec } from "../../src/features/ai/calc/interpret";
import { type CalcSpec, parseCalcSpec } from "../../src/features/ai/calc/spec";
import { readCalc } from "../../src/features/ai/calc/read";
import blind from "../fixtures/calc-eval-blind.json";
import loose from "../fixtures/calc-eval-loose.json";
import cases from "../fixtures/calc-eval.json";

const CATEGORIES = [
  "Food & Dining",
  "Transportation",
  "Shopping",
  "Entertainment",
  "Bills & Utilities",
  "Healthcare",
  "Education",
  "Travel",
  "Personal Care",
  "Other",
  "Salary",
  "Freelance",
];
// A fixed "today" so the prompts, and what "October" or "last month" mean, are the same on every run.
const TODAY = new Date(2026, 11, 13);

type Case = { q: string; want: CalcSpec };
const set = cases as unknown as Case[];

const stable = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );

// The app reads these itself, without a model. "blind" was written by somebody who had not seen the reader; it got 53 of the 70
// right and 2 wrong at first, before the misses were fixed.
describe("Calc eval: read in code", () => {
  for (const [name, list] of Object.entries({ first: cases, loose, blind })) {
    it(`reads the ${name} questions, and never one of them wrongly`, () => {
      (list as unknown as Case[]).forEach(({ q, want }) => {
        // Plain arithmetic is handled before this.
        if (want.op === "calc") return;
        const read = readCalc(q, { today: TODAY, categories: CATEGORIES, payees: ["Swiggy", "Amazon", "Uber", "Zomato", "Landlord"], usual: "this_month" });
        expect(stable(read ?? { op: "unsupported" }), q).to.equal(stable(want));
      });
    });
  }

  it("passes on what it can't place, instead of leaving it out", () => {
    ["how much did I spend excluding rent this month", "expenses over 500 last month", "food spending on weekends last month", "how much did I spend on my cat this year", "food and shopping together this month"].forEach((q) =>
      expect(readCalc(q, { today: TODAY, categories: CATEGORIES, payees: ["Swiggy"], usual: "this_month" }), q).to.equal(null),
    );
  });
});

describe("Calc eval: the question set", () => {
  it("has 60 questions whose expected specs are all valid", () => {
    expect(set).to.have.length(60);
    set.forEach(({ q, want }) => {
      const parsed = parseCalcSpec(want);
      expect(parsed.ok, q).to.equal(true);
    });
    expect(new Set(set.map((c) => c.q)).size, "no repeats").to.equal(60);
  });

  it("covers every operation", () => {
    const ops = new Set(set.map((c) => c.want.op));
    ["sum", "avg", "count", "min", "max", "share", "change", "top", "whatif", "calc", "unsupported"].forEach((op) => expect(ops.has(op as CalcSpec["op"]), op).to.equal(true));
  });

  it("vets a reading: invented names and word-sums are turned away, real ones kept", () => {
    const get = (q: string) => set.find((c) => c.q === q)!;
    const earn = get("how much did I earn last month");
    expect(vetSpec({ ...earn.want, category: "Entertainment" } as CalcSpec, earn.q)).to.equal(null);
    expect(vetSpec(earn.want, earn.q)).to.not.equal(null);
    const food = get("how much did I spend on food last month");
    expect(vetSpec(food.want, food.q)).to.not.equal(null);
    const swiggy = get("how much did I spend on Swiggy last month");
    expect(vetSpec(swiggy.want, swiggy.q)).to.not.equal(null);
    expect(vetSpec({ ...swiggy.want, merchant: "Uber" } as CalcSpec, swiggy.q)).to.equal(null);
    expect(vetSpec({ op: "calc", expr: "18% of 4500" }, "what did I spend yesterday")).to.equal(null);
    expect(vetSpec({ op: "calc", expr: "450 * 12" }, "450 * 12")).to.not.equal(null);
  });

  it("accepts every expected spec in the set (the vetting never turns away a right answer)", () => {
    set.forEach(({ q, want }) => expect(vetSpec(want, q), q).to.not.equal(null));
  });
});

/** Reads an optional setting without failing when it isn't there. */
const setting = (names: string[]) => cy.env(names).then((v) => v as Record<string, string | undefined>);

describe("Calc eval: write prompts", () => {
  it("writes one prompt per question when asked", () => {
    setting(["CALC_EVAL_PROMPTS", "CALC_EVAL_GRAMMAR"]).then(({ CALC_EVAL_PROMPTS: prompts, CALC_EVAL_GRAMMAR: grammarPath }) => {
      if (!prompts) return;
      const lines = set.map((c) => JSON.stringify({ messages: buildInterpretMessages(c.q, { today: TODAY, categories: CATEGORIES }) }));
      cy.writeFile(prompts, lines.join("\n") + "\n");
      if (grammarPath) cy.writeFile(grammarPath, calcGrammar());
    });
  });
});

describe("Calc eval: score replies", () => {
  it("scores the model's replies when asked", () => {
    setting(["CALC_EVAL_REPLIES", "CALC_EVAL_REPORT"]).then(({ CALC_EVAL_REPLIES: replies, CALC_EVAL_REPORT: report }) => {
      if (!replies) return;
      cy.readFile(replies).then((raw: string) => {
        const lines = raw.split("\n").filter((l) => l.trim());
        expect(lines).to.have.length(set.length);
        let exact = 0;
        let rejected = 0;
        let wrong = 0;
        const byOp: Record<string, [number, number]> = {};
        const out: string[] = [];
        lines.forEach((line, i) => {
          const { q, want } = set[i];
          const reply = (JSON.parse(line) as { reply: string }).reply;
          const read = parseInterpretReply(reply);
          const spec = read.ok ? read.spec : read.reason === "unsupported" ? ({ op: "unsupported" } as CalcSpec) : null;
          const vetted = spec && vetSpec(spec, q);
          // "rejected" is safe: the question takes the ordinary path. "wrong" is the dangerous one: a
          // valid-looking reading that isn't what was asked, which would be answered confidently.
          const isExact = !!vetted && stable(vetted) === stable(want);
          const isRejected = !vetted || (vetted.op === "unsupported" && want.op !== "unsupported");
          const slot = (byOp[want.op] ??= [0, 0]);
          slot[1] += 1;
          if (isExact) {
            exact += 1;
            slot[0] += 1;
          } else if (isRejected) rejected += 1;
          else wrong += 1;
          out.push(`${isExact ? "PASS" : isRejected ? "SAFE" : "WRONG"} ${q} | got ${reply.trim()}`);
        });
        const n = set.length;
        const pct = (x: number) => `${x}/${n} (${Math.round((x / n) * 100)}%)`;
        out.push("", `Exact: ${pct(exact)}`, `Turned away, ordinary path used (safe): ${pct(rejected)}`, `Wrong but confident (unsafe): ${pct(wrong)}`);
        out.push("By operation (exact): " + Object.entries(byOp).map(([op, [ok, total]]) => `${op} ${ok}/${total}`).join(", "));
        cy.writeFile(report ?? "cypress/calc-eval-report.txt", out.join("\n") + "\n");
      });
    });
  });
});
