import { RELATIVE_PERIODS } from "./spec";

/**
 * The shape the model's calculation spec must have, written two ways from the same vocabulary: a
 * GBNF grammar for llama.cpp (one rule per operation) and a JSON Schema for WebLLM (flat: every field
 * optional, `op` required, because JSON Schema engines cope better with that). `parseCalcSpec` checks
 * which fields each operation really needs either way.
 */

const OPS = ["sum", "avg", "count", "min", "max", "share", "change", "top", "whatif", "calc", "unsupported"] as const;
const MEASURES = ["expense", "income", "net"] as const;
const PER = ["day", "week", "month"] as const;
const BY = ["category", "merchant", "day"] as const;
const DIRECTIONS = ["cut", "raise"] as const;

/** Quoted choice list for GBNF: ("\"a\"" | "\"b\""). */
const choice = (values: readonly string[]) => `( ${values.map((v) => `"\\"${v}\\""`).join(" | ")} )`;

/**
 * GBNF for llama.cpp. The root rule is `root`. Each operation has its own rule with a fixed key order
 * and only the fields it needs, so a reply can't be a `share` with a `measure`, or a `calc` written in
 * words. (Which category or merchant, and whether it was asked for, is checked after parsing.)
 */
export function calcGrammar(): string {
  const key = (name: string) => `"\\"${name}\\":" ws`;
  const op = (name: string) => `"\\"op\\":" ws "\\"${name}\\""`;
  return [
    `root ::= sum | avg | count | minmax | share | change | top | whatif | calc | unsupported`,
    `ws ::= [ ]?`,
    // sum, count, min and max take no "per"; avg may.
    `sum ::= "{" ws ${op("sum")} "," ws ${key("measure")} measure filter "," ws ${key("period")} periodv ws "}"`,
    `count ::= "{" ws ${op("count")} "," ws ${key("measure")} measure filter "," ws ${key("period")} periodv ws "}"`,
    `minmax ::= "{" ws ( ${op("min")} | ${op("max")} ) "," ws ${key("measure")} measure filter "," ws ${key("period")} periodv ws "}"`,
    `avg ::= "{" ws ${op("avg")} "," ws ${key("measure")} measure filter "," ws ${key("period")} periodv ( "," ws ${key("per")} per )? ws "}"`,
    `share ::= "{" ws ${op("share")} "," ws ${key("category")} text "," ws ${key("period")} periodv ws "}"`,
    `change ::= "{" ws ${op("change")} "," ws ${key("measure")} measure ( "," ws ${key("category")} text )? "," ws ${key("period")} periodv "," ws ${key("versus")} periodv ws "}"`,
    `top ::= "{" ws ${op("top")} "," ws ${key("by")} ${choice(BY)} "," ws ${key("measure")} ${choice(["expense", "income"])} "," ws ${key("period")} periodv ( "," ws ${key("n")} [1-5] )? ws "}"`,
    `whatif ::= "{" ws ${op("whatif")} "," ws ${key("category")} text "," ws ${key("direction")} ${choice(DIRECTIONS)} "," ws ${key("percent")} number "," ws ${key("period")} periodv ws "}"`,
    `calc ::= "{" ws ${op("calc")} "," ws ${key("expr")} "\\"" [0-9+*/^()%., xkof-]{1,120} "\\"" ws "}"`,
    `unsupported ::= "{" ws ${op("unsupported")} ws "}"`,
    `filter ::= ( "," ws ${key("category")} text )? ( "," ws ${key("merchant")} text )?`,
    `measure ::= ${choice(MEASURES)}`,
    `per ::= ${choice(PER)}`,
    `periodv ::= ${choice(RELATIVE_PERIODS)} | month | range`,
    `month ::= "{" ws "\\"month\\":" ws "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "\\"" ws "}"`,
    `range ::= "{" ws "\\"from\\":" ws date "," ws "\\"to\\":" ws date ws "}"`,
    `date ::= "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "-" [0-9] [0-9] "\\""`,
    `number ::= [0-9] [0-9]? [0-9]? [0-9]? ( "." [0-9] [0-9]? )?`,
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
