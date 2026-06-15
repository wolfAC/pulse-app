import { Transaction } from "@/db/entities";

export interface WeeklyBars {
  income: number[];
  expenses: number[];
  net: number[];
  netRaw: number[];
}

/**
 * Computes normalized values for weekly bars visualization.
 * Transforms transaction data into 4-bucket arrays (Wk 1 - Wk 4).
 */
export function computeWeeklyBars(filtered: Transaction[]): WeeklyBars {
  const incomeW: [number, number, number, number] = [0, 0, 0, 0];
  const expW: [number, number, number, number] = [0, 0, 0, 0];

  filtered.forEach((tx) => {
    const date = new Date(tx.transactionDate);
    const day = date.getDate();
    const wk = Math.min(Math.floor((day - 1) / 7), 3) as 0 | 1 | 2 | 3;
    if (tx.type === "income") incomeW[wk] += tx.amount;
    else expW[wk] += tx.amount;
  });

  const maxInc = Math.max(...incomeW, 1);
  const maxExp = Math.max(...expW, 1);
  const netRaw = incomeW.map((v, i) => v - expW[i]);
  const maxNet = Math.max(...netRaw.map(Math.abs), 1);

  return {
    income: incomeW.map((v) => v / maxInc),
    expenses: expW.map((v) => v / maxExp),
    net: netRaw.map((v) => Math.abs(v) / maxNet),
    netRaw,
  };
}

/**
 * Finance-specific formatters
 */

export const formatFinanceDate = (d: number | string) => {
  const date = new Date(d);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${date.getFullYear()}`;
};
