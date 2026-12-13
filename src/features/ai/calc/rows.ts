import type { Transaction } from "../../../db/entities";
import { dayOf } from "./period";
import type { CalcRow } from "./spec";

/** How far back the calculator looks: whole calendar months before the current one. */
export const CALC_HISTORY_MONTHS = 24;

/** First day (YYYY-MM-DD) of the window the calculator reads, counted back from `today`. */
export function calcWindowStart(today: Date, months: number = CALC_HISTORY_MONTHS): string {
  const d = new Date(today.getFullYear(), today.getMonth() - months, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export type CalcContextFilter = "all" | "work" | "personal";

/**
 * The slim row the calculator needs, or null when a transaction can't be used (no readable date, no
 * usable amount, unknown type). Only these fields are kept: notes, accounts and tags never reach the
 * calculator, and nothing here is ever put in a prompt.
 */
export function toCalcRow(tx: Pick<Transaction, "transactionDate" | "amount" | "type" | "category" | "counterParty">): CalcRow | null {
  const date = tx.transactionDate ? dayOf(tx.transactionDate) : null;
  if (!date) return null;
  if (tx.type !== "income" && tx.type !== "expense") return null;
  if (typeof tx.amount !== "number" || !Number.isFinite(tx.amount)) return null;
  const merchant = tx.counterParty?.trim();
  return { date, amount: tx.amount, type: tx.type, category: tx.category?.trim() || "Other", ...(merchant ? { merchant } : {}) };
}

/**
 * Turns stored transactions into calculator rows. Soft-deleted ones are dropped, and `context` keeps
 * only work or personal transactions; "all" keeps everything, which is what the monthly totals the
 * quick answers use are built from, so both paths agree by default.
 */
export function buildCalcRows(
  transactions: readonly (Pick<Transaction, "transactionDate" | "amount" | "type" | "category" | "counterParty"> & {
    deleted?: boolean;
    context?: "work" | "personal";
  })[],
  context: CalcContextFilter = "all",
): CalcRow[] {
  const rows: CalcRow[] = [];
  for (const tx of transactions) {
    if (tx.deleted) continue;
    if (context !== "all" && (tx.context ?? "personal") !== context) continue;
    const row = toCalcRow(tx);
    if (row) rows.push(row);
  }
  return rows;
}
