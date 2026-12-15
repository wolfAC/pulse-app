// Finds saved payments that probably belong to a loan, so the user can tick them and have them counted.
// Pure code, no imports (Cypress loads this file directly).

export interface LinkableTx {
  id: string;
  type: string;
  amount: number;
  category?: string;
  counterParty?: string;
  note?: string;
  /** ISO timestamp */
  transactionDate: string;
  loanId?: string;
  deleted?: boolean;
}

export interface LinkableLoan {
  title: string;
  lender?: string;
  emiAmount: number;
}

export interface LinkCandidate<T extends LinkableTx = LinkableTx> {
  tx: T;
  /** Higher is a better match */
  score: number;
  /** Why it was suggested, in plain words */
  reasons: string[];
}

const STOP = new Set(["loan", "loans", "emi", "bank", "finance", "financial", "the", "and", "personal", "home", "car", "bike", "gold", "payment", "pay", "ltd", "pvt", "limited", "india", "services", "capital", "monthly", "weekly", "instalment", "installment"]);

/** The distinctive words of a loan's name and lender ("Slice", "Kreditbee"), lower-cased. */
export function loanWords(loan: Pick<LinkableLoan, "title" | "lender">): string[] {
  const words = `${loan.title} ${loan.lender ?? ""}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
  return [...new Set(words)];
}

/**
 * Expenses from the last `months` months that are not yet linked to a loan and look like its payments:
 * the payee or note shares a distinctive word with the loan, or the amount is within 10% of the EMI in
 * the EMI & Loans category. Best match first.
 */
export function linkCandidates<T extends LinkableTx>(loan: LinkableLoan, txs: T[], now: Date = new Date(), months = 12): LinkCandidate<T>[] {
  const since = new Date(now);
  since.setMonth(since.getMonth() - months);
  const words = loanWords(loan);
  const out: LinkCandidate<T>[] = [];

  for (const tx of txs) {
    if (tx.deleted || tx.type !== "expense" || tx.loanId) continue;
    if (new Date(tx.transactionDate) < since) continue;
    const text = `${tx.counterParty ?? ""} ${tx.note ?? ""}`.toLowerCase().replace(/[^a-z0-9]+/g, " ");
    const compact = text.replace(/ /g, "");
    const reasons: string[] = [];
    let score = 0;
    for (const w of words) {
      if (text.includes(w) || compact.includes(w)) {
        score += 2;
        reasons.push(`matches "${w}"`);
      }
    }
    const near = loan.emiAmount > 0 && Math.abs(tx.amount - loan.emiAmount) <= loan.emiAmount * 0.1;
    if (near) {
      score += 1;
      reasons.push("close to the EMI");
    }
    if (tx.category === "EMI & Loans") score += 1;
    // A name match is required unless the loan has no distinctive name and the amount and category both fit.
    const named = score >= 2 && reasons.some((r) => r.startsWith("matches"));
    const unnamedFit = words.length === 0 && near && tx.category === "EMI & Loans";
    if (named || unnamedFit) out.push({ tx, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score || b.tx.transactionDate.localeCompare(a.tx.transactionDate));
}
