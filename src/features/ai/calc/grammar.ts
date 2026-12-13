import { RELATIVE_PERIODS } from "./spec";

/**
 * The shape the model's calculation spec must have, written two ways from the same vocabulary: a
 * GBNF grammar for llama.cpp and a JSON Schema for WebLLM. The shape is deliberately flat (every
 * field optional, `op` required) because small models and grammar engines both cope better with it;
 * `parseCalcSpec` then checks which fields each operation really needs.
 */

const OPS = ["sum", "avg", "count", "min", "max", "share", "change", "top", "whatif", "calc", "unsupported"] as const;
const MEASURES = ["expense", "income", "net"] as const;
const PER = ["day", "week", "month"] as const;
const BY = ["category", "merchant", "day"] as const;
const DIRECTIONS = ["cut", "raise"] as const;

/** Quoted choice list for GBNF: ("\"a\"" | "\"b\""). */
const choice = (values: readonly string[]) => `( ${values.map((v) => `"\\"${v}\\""`).join(" | ")} )`;

/** GBNF for llama.cpp. The root rule is `root`. */
export function calcGrammar(): string {
  return [
    `root ::= "{" ws member ( "," ws member )* ws "}"`,
    `ws ::= [ ]?`,
    `member ::= op | measure | category | merchant | period | versus | per | by | n | direction | percent | expr`,
    `op ::= "\\"op\\":" ws ${choice(OPS)}`,
    `measure ::= "\\"measure\\":" ws ${choice(MEASURES)}`,
    `category ::= "\\"category\\":" ws text`,
    `merchant ::= "\\"merchant\\":" ws text`,
    `period ::= "\\"period\\":" ws periodv`,
    `versus ::= "\\"versus\\":" ws periodv`,
    `periodv ::= ${choice(RELATIVE_PERIODS)} | month | range`,
    `month ::= "{" ws "\\"month\\":" ws "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "\\"" ws "}"`,
    `range ::= "{" ws "\\"from\\":" ws date "," ws "\\"to\\":" ws date ws "}"`,
    `date ::= "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "-" [0-9] [0-9] "\\""`,
    `per ::= "\\"per\\":" ws ${choice(PER)}`,
    `by ::= "\\"by\\":" ws ${choice(BY)}`,
    `n ::= "\\"n\\":" ws [1-5]`,
    `direction ::= "\\"direction\\":" ws ${choice(DIRECTIONS)}`,
    `percent ::= "\\"percent\\":" ws [0-9] [0-9]? [0-9]? [0-9]? ( "." [0-9] [0-9]? )?`,
    `expr ::= "\\"expr\\":" ws "\\"" [0-9a-zA-Z+*/^()%., -]{1,120} "\\""`,
    `text ::= "\\"" [A-Za-z0-9 &'.-]{1,60} "\\""`,
  ].join("\n");
}

/** JSON Schema (as text) for WebLLM's `response_format`. */
export function calcJsonSchema(): string {
  const period = {
    anyOf: [
      { enum: [...RELATIVE_PERIODS] },
      { type: "object", properties: { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" } }, required: ["month"], additionalProperties: false },
      {
        type: "object",
        properties: { from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" } },
        required: ["from", "to"],
        additionalProperties: false,
      },
    ],
  };
  return JSON.stringify({
    type: "object",
    properties: {
      op: { enum: [...OPS] },
      measure: { enum: [...MEASURES] },
      category: { type: "string", maxLength: 60 },
      merchant: { type: "string", maxLength: 60 },
      period,
      versus: period,
      per: { enum: [...PER] },
      by: { enum: [...BY] },
      n: { type: "integer", minimum: 1, maximum: 5 },
      direction: { enum: [...DIRECTIONS] },
      percent: { type: "number", exclusiveMinimum: 0, maximum: 1000 },
      expr: { type: "string", maxLength: 120 },
    },
    required: ["op"],
    additionalProperties: false,
  });
}
