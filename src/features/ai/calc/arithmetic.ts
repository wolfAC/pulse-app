import { evaluateExpression } from "./expression";

const LEAD = /^(?:please\s+)?(?:what(?:'s|\s+is)|calculate|calc|compute|work\s+out|solve|how\s+much\s+is)\s*[:,]?\s*/i;

/**
 * Pure sums need no model at all: "what is 18% of 4500", "450*12", "calculate 1,200 / 4". Returns the
 * expression when the whole message is one (a number with an operator or "% of", and nothing else
 * the calculator doesn't understand), or null for anything that is a real question about the data.
 */
export function extractArithmetic(question: string): string | null {
  const text = question.trim().replace(/[?=\s]+$/, "").replace(LEAD, "").trim();
  if (!text || !/\d/.test(text)) return null;
  const hasOperator = /[+*/^×÷%]|\d\s*-\s*[\d(.]|\d\s+x\s+\d|\bof\b|\btimes\b/i.test(text);
  if (!hasOperator) return null;
  return evaluateExpression(text).ok ? text : null;
}
