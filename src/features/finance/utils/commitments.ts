// What counts as a fixed commitment: money that goes out on a schedule whether or not you feel like
// spending (an EMI, a loan instalment, a recurring payment you set up). No imports (Cypress loads this directly).

export const LOAN_CATEGORY = "EMI & Loans";

export interface CommitmentShape {
  type: string;
  category?: string;
  loanId?: string;
  recurringId?: string;
  /** Set when the payment settles money the user owes a person */
  debtId?: string;
}

/** An expense in the EMI & Loans category, an instalment linked to a loan, a payment towards money owed to a person, or one posted from a recurring payment. */
export function isFixedCommitment(t: CommitmentShape): boolean {
  if (t.type !== "expense") return false;
  return t.category === LOAN_CATEGORY || !!t.loanId || !!t.debtId || !!t.recurringId;
}

/** True for loans and EMIs, which are obligations rather than subscriptions. */
export function isLoanPayment(t: CommitmentShape): boolean {
  return t.category === LOAN_CATEGORY || !!t.loanId || !!t.debtId;
}
