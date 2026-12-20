import type { ActionSpec, FieldSpec } from "./types";

/**
 * The shape the model's reading must have, written two ways from the same registry: GBNF for
 * llama.cpp and JSON Schema for WebLLM. Only registered actions and their known fields can appear;
 * a field the message does not mention is `null`. What the values mean is checked afterwards in code.
 */

const q = (s: string) => `"\\"${s}\\""`;
const rule = (name: string) => name.replace(/_/g, "-");

function fieldRule(f: FieldSpec): string {
  if (typeof f.kind === "object") return `( ${f.kind.enum.map(q).join(" | ")} | "null" )`;
  if (f.kind === "date") return `( "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-9] [0-9] "-" [0-9] [0-9] "\\"" | "null" )`;
  if (f.kind === "number") return `( [0-9]{1,9} ( "." [0-9]{1,2} )? | "null" )`;
  if (f.kind === "time") return `( "\\"" [0-2] [0-9] ":" [0-5] [0-9] "\\"" | "null" )`;
  if (f.kind === "month") return `( "\\"" [0-9] [0-9] [0-9] [0-9] "-" [0-1] [0-9] "\\"" | "null" )`;
  return `( "\\"" [A-Za-z0-9 ,.'&()/-]{1,100} "\\"" | "null" )`;
}

export function creationGrammar(actions: readonly ActionSpec[]): string {
  const lines: string[] = [];
  const names = actions.map((a) => rule(a.name));
  lines.push(`root ::= ${[...names, "none"].join(" | ")}`, `ws ::= [ ]?`);
  for (const a of actions) {
    const fields = a.fields.map((f) => `${q(f.key).slice(0, -1)}:" ws ${fieldRule(f)}`);
    lines.push(
      `${rule(a.name)} ::= "{" ws ${'"\\"action\\":"'} ws ${q(a.name)} "," ws ${'"\\"args\\":"'} ws "{" ws ${fields.join(' "," ws ')} ws "}" ws "}"`,
    );
  }
  lines.push(`none ::= "{" ws ${'"\\"action\\":"'} ws ${q("none")} "," ws ${'"\\"args\\":"'} ws "{" ws "}" ws "}"`);
  return lines.join("\n");
}

function fieldSchema(f: FieldSpec): object {
  if (typeof f.kind === "object") return { enum: [...f.kind.enum, null] };
  if (f.kind === "date") return { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" };
  if (f.kind === "number") return { type: ["number", "null"], minimum: 0 };
  if (f.kind === "time") return { type: ["string", "null"], pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" };
  if (f.kind === "month") return { type: ["string", "null"], pattern: "^\\d{4}-(0[1-9]|1[0-2])$" };
  return { type: ["string", "null"], maxLength: 100 };
}

export function creationJsonSchema(actions: readonly ActionSpec[]): string {
  const forAction = (a: ActionSpec) => ({
    type: "object",
    properties: {
      action: { const: a.name },
      args: {
        type: "object",
        properties: Object.fromEntries(a.fields.map((f) => [f.key, fieldSchema(f)])),
        required: a.fields.map((f) => f.key),
        additionalProperties: false,
      },
    },
    required: ["action", "args"],
    additionalProperties: false,
  });
  const none = {
    type: "object",
    properties: { action: { const: "none" }, args: { type: "object", properties: {}, additionalProperties: false } },
    required: ["action", "args"],
    additionalProperties: false,
  };
  return JSON.stringify({ anyOf: [...actions.map(forAction), none] });
}

/** A short list of plan steps, for the optional "suggest steps" call. */
export const STEPS_GRAMMAR = [
  `root ::= "{" ws "\\"steps\\":" ws "[" ws step ( "," ws step ){2,4} ws "]" ws "}"`,
  `ws ::= [ ]?`,
  `step ::= "\\"" [A-Za-z0-9 ,'&()/-]{4,70} "\\""`,
].join("\n");

export const STEPS_JSON_SCHEMA = JSON.stringify({
  type: "object",
  properties: { steps: { type: "array", items: { type: "string", minLength: 4, maxLength: 70 }, minItems: 3, maxItems: 5 } },
  required: ["steps"],
  additionalProperties: false,
});
