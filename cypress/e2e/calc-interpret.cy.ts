// Turning a question into a calculation spec: the constrained shape, the prompt, and reading replies.
import { extractArithmetic } from "../../src/features/ai/calc/arithmetic";
import { calcGrammar, calcJsonSchema } from "../../src/features/ai/calc/grammar";
import {
  buildInterpretMessages,
  interpretOptions,
  interpretQuestion,
  parseInterpretReply,
} from "../../src/features/ai/calc/interpret";
import { RELATIVE_PERIODS } from "../../src/features/ai/calc/spec";

const ctx = { today: new Date(2026, 11, 13), categories: ["Food & Dining", "Shopping", "Transportation"] };

describe("Calc interpret: the shape the model must follow", () => {
  it("writes a grammar that names every period, operation and rule", () => {
    const g = calcGrammar();
    expect(g).to.match(/^root ::= /);
    RELATIVE_PERIODS.forEach((p) => expect(g, p).to.contain(`\\"${p}\\"`));
    ["sum", "avg", "count", "min", "max", "share", "change", "top", "whatif", "calc", "unsupported"].forEach((op) => expect(g, op).to.contain(`\\"${op}\\"`));
    // Every rule that is used is defined.
    const defined = new Set([...g.matchAll(/^(\w+) ::=/gm)].map((m) => m[1]));
    const used = new Set([...g.matchAll(/(?:^|[\s|(])([a-z]\w*)(?=[\s)|]|$)/gm)].map((m) => m[1]));
    ["root", "ws", "sum", "avg", "count", "minmax", "share", "change", "top", "whatif", "calc", "unsupported", "measure", "periodv", "month", "range", "date", "text", "number"].forEach((r) => expect(defined.has(r), r).to.equal(true));
    // Each operation has its own rule, so a reply can't carry fields that operation doesn't take.
    expect(g).to.match(/^share ::= [^\n]*"\\"category\\":"[^\n]*"\\"period\\":"[^\n]*\n/m);
    expect(g.split("\n").find((l) => l.startsWith("share ::="))).to.not.contain("measure");
    // A calculation can only be written in digits and operators, never in words.
    expect(g.split("\n").find((l) => l.startsWith("calc ::="))).to.contain("[0-9+*/^()%., xkof-]");
    used.forEach((r) => {
      if (!defined.has(r)) expect(["ws"], `undefined rule ${r}`).to.include(r);
    });
  });

  it("writes a JSON Schema that requires only the operation", () => {
    const schema = JSON.parse(calcJsonSchema());
    expect(schema.type).to.equal("object");
    expect(schema.required).to.deep.equal(["op"]);
    expect(schema.additionalProperties).to.equal(false);
    expect(schema.properties.op.enum).to.include.members(["sum", "whatif", "unsupported"]);
    expect(schema.properties.period.anyOf).to.have.length(3);
    expect(schema.properties.percent.maximum).to.equal(1000);
  });

  it("asks for a short, deterministic reply held to that shape", () => {
    const o = interpretOptions();
    expect(o.temperature).to.equal(0);
    expect(o.maxTokens).to.be.lessThan(200);
    expect(o.grammar).to.equal(calcGrammar());
    expect(o.jsonSchema).to.equal(calcJsonSchema());
  });
});

describe("Calc interpret: pure arithmetic needs no model", () => {
  const sums: [string, string][] = [
    ["what is 18% of 4500?", "18% of 4500"],
    ["What's 450*12", "450*12"],
    ["calculate 1,200 / 4", "1,200 / 4"],
    ["450 * 12 + 300", "450 * 12 + 300"],
    ["how much is 15% of 2,000?", "15% of 2,000"],
    ["compute (20 + 30) x 3", "(20 + 30) x 3"],
    ["12 - 5", "12 - 5"],
  ];
  sums.forEach(([q, expr]) => it(`reads "${q}"`, () => expect(extractArithmetic(q)).to.equal(expr)));

  it("leaves real questions to the model", () => {
    [
      "how much did I spend on food?",
      "what is my savings rate",
      "what is 2026",
      "how much is 5",
      "what is my salary x 12",
      "spent 450 on lunch",
      "what is process.exit(1)",
      "average food spend per week",
      "",
    ].forEach((q) => expect(extractArithmetic(q), q).to.equal(null));
  });
});

describe("Calc interpret: the prompt", () => {
  const messages = buildInterpretMessages('what did I spend on "food"?', ctx);

  it("tells the model today's date and the user's categories", () => {
    expect(messages[0].role).to.equal("system");
    expect(messages[0].content).to.contain("2026-12-13 (Sunday)").and.contain("Food & Dining, Shopping, Transportation");
  });

  it("shows worked examples as earlier turns, then quotes the question as data", () => {
    const roles = messages.map((m) => m.role);
    expect(roles.filter((r) => r === "assistant").length).to.be.greaterThan(6);
    expect(roles[roles.length - 1]).to.equal("user");
    expect(messages[messages.length - 1].content).to.equal("Question: \"what did I spend on 'food'?\"");
  });

  it("keeps it short and never includes any transaction or amount from the user's data", () => {
    const words = messages.map((m) => m.content).join(" ").split(/\s+/).length;
    expect(words).to.be.lessThan(700);
    expect(buildInterpretMessages("q", { ...ctx, categories: [] })[0].content).to.contain("none yet");
    expect(buildInterpretMessages("q", { ...ctx, categories: Array.from({ length: 40 }, (_, i) => `C${i}`) })[0].content).not.to.contain("C20");
  });

  it("has examples that are themselves valid specs", () => {
    messages.filter((m) => m.role === "assistant").forEach((m) => {
      const r = parseInterpretReply(m.content);
      expect(r.ok || r.reason === "unsupported", m.content).to.equal(true);
    });
  });
});

describe("Calc interpret: reading the reply", () => {
  it("accepts a valid spec, with or without text around it", () => {
    const spec = '{"op":"sum","measure":"expense","category":"Shopping","period":"last_month"}';
    expect(parseInterpretReply(spec)).to.deep.equal({ ok: true, spec: JSON.parse(spec) });
    expect(parseInterpretReply("```json\n" + spec + "\n```").ok).to.equal(true);
    expect(parseInterpretReply("Sure: " + spec + " hope that helps").ok).to.equal(true);
  });

  it("reads nested periods and braces inside strings", () => {
    const r = parseInterpretReply('{"op":"avg","measure":"expense","period":{"month":"2026-03"},"per":"week","category":"A}B"}');
    expect(r.ok).to.equal(true);
    expect(r.ok && r.spec.op === "avg" && r.spec.period).to.deep.equal({ month: "2026-03" });
  });

  it("separates 'cannot calculate' from 'bad output'", () => {
    const unsupported = parseInterpretReply('{"op":"unsupported"}');
    expect(!unsupported.ok && unsupported.reason).to.equal("unsupported");
    const garbage = parseInterpretReply("I think you spent a lot");
    expect(!garbage.ok && garbage.reason).to.equal("no_json");
    expect(!parseInterpretReply("{op: sum}").ok).to.equal(true);
    const bad = parseInterpretReply('{"op":"sum","measure":"profit","period":"this_month"}');
    expect(!bad.ok && bad.reason).to.equal("invalid");
  });

  it("rejects every kind of out-of-range or unknown content", () => {
    [
      '{"op":"sum","measure":"expense"}', // no period
      '{"op":"sum","measure":"expense","period":"next_month"}',
      '{"op":"top","by":"day","measure":"expense","period":"this_month","n":50}',
      '{"op":"whatif","category":"Food","direction":"cut","percent":-5,"period":"this_month"}',
      '{"op":"rm -rf /"}',
      '{"op":"sum","measure":"expense","period":{"month":"2026-99"}}',
      '{"measure":"expense","period":"this_month"}',
      "[]",
      "{",
    ].forEach((reply) => expect(parseInterpretReply(reply).ok, reply).to.equal(false));
  });

  it("asks the model once with the constrained options and reads what comes back", async () => {
    const seen: { messages: number; grammar?: string; jsonSchema?: string }[] = [];
    const answer = await interpretQuestion(
      async (messages, options) => {
        seen.push({ messages: messages.length, grammar: options.grammar, jsonSchema: options.jsonSchema });
        return '{"op":"share","category":"Shopping","period":"this_month"}';
      },
      "how much of my spending is shopping",
      ctx,
    );
    expect(answer.ok).to.equal(true);
    expect(seen).to.have.length(1);
    expect(seen[0].grammar).to.equal(calcGrammar());
    expect(seen[0].jsonSchema).to.equal(calcJsonSchema());
  });

  it("reports a failure instead of throwing when the model can't be reached", async () => {
    const answer = await interpretQuestion(async () => {
      throw new Error("The model is not loaded.");
    }, "q", ctx);
    expect(answer.ok).to.equal(false);
    expect(!answer.ok && answer.message).to.equal("The model is not loaded.");
  });
});
