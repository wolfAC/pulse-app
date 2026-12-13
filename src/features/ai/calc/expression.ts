/**
 * Plain arithmetic for questions like "18% of 4500" or "450*12+300". A small recursive-descent
 * parser, so nothing is ever evaluated as code: any character outside numbers, `+ - * / ^ ( ) %`
 * and the words "of", "x", "times" is rejected, and length and depth are capped.
 *
 *   expr   = term   (("+" | "-") term)*
 *   term   = power  (("*" | "/" | "x" | "of" | "times") power)*
 *   power  = unary  ("^" power)?
 *   unary  = ("-" | "+") unary | atom
 *   atom   = number "%"? | "(" expr ")" "%"?
 *
 * A trailing "%" divides by 100 on its own ("18% of 4500" is 0.18 * 4500).
 */

export type ExprResult = { ok: true; value: number } | { ok: false; reason: string };

const MAX_LENGTH = 120;
const MAX_DEPTH = 20;

type Token = { t: "num"; v: number } | { t: "op"; v: string };

class ExprError extends Error {}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  const s = input.toLowerCase().replace(/[₹$€£]|\brs\.?|\binr\b/g, " ");
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t") {
      i += 1;
      continue;
    }
    const num = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (num) {
      let value = Number(num[0].replace(/,/g, ""));
      i += num[0].length;
      // "50k" means 50,000. Any other letters after a number are rejected below.
      if (s[i] === "k" && !/[a-z]/.test(s[i + 1] ?? "")) {
        value *= 1000;
        i += 1;
      }
      tokens.push({ t: "num", v: value });
      continue;
    }
    if ("+-*/^()%".includes(c)) {
      tokens.push({ t: "op", v: c });
      i += 1;
      continue;
    }
    if (c === "×") {
      tokens.push({ t: "op", v: "*" });
      i += 1;
      continue;
    }
    if (c === "÷") {
      tokens.push({ t: "op", v: "/" });
      i += 1;
      continue;
    }
    const word = /^[a-z]+/.exec(s.slice(i))?.[0];
    // A word operator must stand apart from digits and letters, so "0x10" is not "0 times 10".
    const touches = /[0-9a-z]/.test(s[i - 1] ?? " ") || /[0-9a-z]/.test(s[i + (word?.length ?? 0)] ?? " ");
    if (word && !touches && (word === "of" || word === "x" || word === "times")) {
      tokens.push({ t: "op", v: "*" });
      i += word.length;
      continue;
    }
    throw new ExprError("Only numbers and + - * / ^ ( ) % can be used.");
  }
  return tokens;
}

export function evaluateExpression(input: string): ExprResult {
  if (input.length > MAX_LENGTH) return { ok: false, reason: "That expression is too long." };
  try {
    const tokens = tokenize(input);
    if (!tokens.length) return { ok: false, reason: "Nothing to calculate." };
    let pos = 0;
    const isOp = (v: string) => {
      const tok = tokens[pos];
      return tok?.t === "op" && tok.v === v;
    };

    const atom = (depth: number): number => {
      if (depth > MAX_DEPTH) throw new ExprError("That expression is nested too deeply.");
      const tok = tokens[pos];
      if (!tok) throw new ExprError("The expression ends too early.");
      if (tok.t === "num") {
        pos += 1;
        if (isOp("%")) {
          pos += 1;
          return tok.v / 100;
        }
        return tok.v;
      }
      if (tok.v === "(") {
        pos += 1;
        const inner = expr(depth + 1);
        if (!isOp(")")) throw new ExprError("A bracket is not closed.");
        pos += 1;
        if (isOp("%")) {
          pos += 1;
          return inner / 100;
        }
        return inner;
      }
      throw new ExprError("The expression isn't valid.");
    };
    const unary = (depth: number): number => {
      if (depth > MAX_DEPTH) throw new ExprError("That expression is nested too deeply.");
      if (isOp("-")) {
        pos += 1;
        return -unary(depth + 1);
      }
      if (isOp("+")) {
        pos += 1;
        return unary(depth + 1);
      }
      return atom(depth);
    };
    const power = (depth: number): number => {
      const base = unary(depth);
      if (isOp("^")) {
        pos += 1;
        return base ** power(depth + 1);
      }
      return base;
    };
    const term = (depth: number): number => {
      let value = power(depth);
      while (isOp("*") || isOp("/")) {
        const op = (tokens[pos] as { v: string }).v;
        pos += 1;
        const right = power(depth);
        if (op === "/" && right === 0) throw new ExprError("Can't divide by zero.");
        value = op === "*" ? value * right : value / right;
      }
      return value;
    };
    const expr = (depth: number): number => {
      let value = term(depth);
      while (isOp("+") || isOp("-")) {
        const op = (tokens[pos] as { v: string }).v;
        pos += 1;
        const right = term(depth);
        value = op === "+" ? value + right : value - right;
      }
      return value;
    };

    const value = expr(0);
    if (pos < tokens.length) throw new ExprError("The expression isn't valid.");
    if (!Number.isFinite(value) || Math.abs(value) > 1e15) throw new ExprError("That number is too large.");
    return { ok: true, value };
  } catch (e) {
    return { ok: false, reason: e instanceof ExprError ? e.message : "The expression isn't valid." };
  }
}
