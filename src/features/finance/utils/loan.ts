// Loan maths: EMI, total payable, the instalment schedule and how far along a loan is. Pure code
// (nothing here is ever left to the assistant's model). Amounts are rounded to the paisa.
// No imports from the app except the sibling recurrence helpers (Cypress loads this file directly).
import { advanceDue, anchorDayOf } from "./recurrence";

export type RateType = "reducing" | "flat";

export interface LoanTerms {
  principal: number;
  /** Annual interest rate in percent, e.g. 9.5 */
  annualRatePct: number;
  tenureMonths: number;
  rateType: RateType;
}

/** One instalment of an irregular schedule (a lender that sends a list of dates and amounts). */
export interface ScheduleEntry {
  /** YYYY-MM-DD */
  date: string;
  amount: number;
}

export interface LoanShape extends LoanTerms {
  /** The EMI actually paid (the user's figure wins over the formula; banks round differently). */
  emiAmount: number;
  /** YYYY-MM-DD */
  firstEmiDate: string;
  /** "quick" loans were entered as "EMI and months left": no interest is invented for them. */
  mode?: "terms" | "quick";
  /** Instalments (and their total) paid before the loan was tracked here. */
  priorPaidCount?: number;
  priorPaidAmount?: number;
  /** The instalments still to come, when the amounts differ from month to month. */
  customSchedule?: ScheduleEntry[];
  /** The day of the month the EMI falls on, when `firstEmiDate` can't carry it (a 31st shifted back through February). */
  emiDay?: number;
}

export interface Instalment {
  /** 1-based number */
  n: number;
  payment: number;
  interest: number;
  principal: number;
  /** Principal still owed after this instalment */
  balance: number;
  /** Set for an irregular schedule */
  date?: string;
}

export const round2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;

export function validateTerms(t: LoanTerms): string | null {
  if (!Number.isFinite(t.principal) || t.principal <= 0) return "Enter the loan amount.";
  if (!Number.isFinite(t.annualRatePct) || t.annualRatePct < 0 || t.annualRatePct > 60) return "Interest rate must be between 0 and 60%.";
  if (!Number.isInteger(t.tenureMonths) || t.tenureMonths < 1 || t.tenureMonths > 600) return "Tenure must be 1 to 600 months.";
  return null;
}

/** The monthly instalment the formula gives. Reducing balance by default; "flat" charges interest on the full amount for the whole tenure. */
export function computeEmi(t: LoanTerms): number {
  if (validateTerms(t)) return 0;
  const n = t.tenureMonths;
  if (t.rateType === "flat") {
    const interest = t.principal * (t.annualRatePct / 100) * (n / 12);
    return round2((t.principal + interest) / n);
  }
  const i = t.annualRatePct / 1200;
  if (i === 0) return round2(t.principal / n);
  const f = Math.pow(1 + i, n);
  return round2((t.principal * i * f) / (f - 1));
}

type ScheduleInput = Pick<LoanShape, "principal" | "annualRatePct" | "tenureMonths" | "rateType" | "emiAmount"> & Partial<Pick<LoanShape, "customSchedule">>;

/** Every instalment, with the interest and principal in it. The last one settles whatever is left, so the schedule always ends at zero. */
export function buildSchedule(loan: ScheduleInput): Instalment[] {
  // An irregular schedule is taken as given: each entry is one instalment, with no interest split.
  if (loan.customSchedule?.length) {
    let balance = round2(loan.customSchedule.reduce((s, e) => s + e.amount, 0));
    return loan.customSchedule.map((e, i) => {
      balance = i === loan.customSchedule!.length - 1 ? 0 : round2(balance - e.amount);
      return { n: i + 1, payment: e.amount, interest: 0, principal: e.amount, balance, date: e.date };
    });
  }

  const n = loan.tenureMonths;
  if (validateTerms(loan) || !(loan.emiAmount > 0)) return [];
  const out: Instalment[] = [];

  if (loan.rateType === "flat") {
    // The same interest and principal in every instalment; the EMI the user entered sets the total.
    const total = round2(loan.emiAmount * n);
    const interestEach = round2((total - loan.principal) / n);
    const principalEach = round2(loan.principal / n);
    let balance = loan.principal;
    for (let k = 1; k <= n; k++) {
      const last = k === n;
      const principal = last ? round2(balance) : principalEach;
      const interest = last ? round2(total - loan.principal - interestEach * (n - 1)) : interestEach;
      balance = last ? 0 : round2(balance - principal);
      out.push({ n: k, payment: round2(principal + interest), interest, principal, balance });
    }
    return out;
  }

  const i = loan.annualRatePct / 1200;
  let balance = loan.principal;
  for (let k = 1; k <= n; k++) {
    const interest = round2(balance * i);
    const last = k === n;
    const principal = last ? round2(balance) : Math.min(round2(loan.emiAmount - interest), balance);
    const payment = round2(principal + interest);
    balance = last ? 0 : round2(balance - principal);
    out.push({ n: k, payment, interest, principal, balance });
  }
  return out;
}

export interface LoanTotals {
  emi: number;
  totalPayable: number;
  totalInterest: number;
  /** Due date of the last instalment (needs the first EMI date) */
  endDate?: string;
}

/** Monthly EMI, total payable and total interest. Pass `emiAmount` to use the user's own EMI instead of the formula's. */
export function loanTotals(terms: LoanTerms, emiAmount?: number, firstEmiDate?: string): LoanTotals {
  const emi = emiAmount && emiAmount > 0 ? round2(emiAmount) : computeEmi(terms);
  const schedule = buildSchedule({ ...terms, emiAmount: emi });
  const totalPayable = round2(schedule.reduce((s, x) => s + x.payment, 0));
  return {
    emi,
    totalPayable,
    totalInterest: round2(totalPayable - terms.principal),
    endDate: firstEmiDate ? dueDateOf(firstEmiDate, terms.tenureMonths - 1) : undefined,
  };
}

/** Due date of the k-th instalment (0 = the first). Keeps the day of the month, so the 31st is safe in short months. */
export function dueDateOf(firstEmiDate: string, k: number, emiDay?: number): string {
  const anchor = emiDay ?? anchorDayOf(firstEmiDate);
  let day = firstEmiDate;
  for (let j = 0; j < k; j++) day = advanceDue(day, "monthly", anchor);
  return day;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The same day of the month `delta` months away (negative goes back), clamped to the length of that month. */
export function shiftMonths(day: string, delta: number, anchorDay?: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  const ny = Math.floor(index / 12);
  const nm = (index % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${pad(nm)}-${pad(Math.min(anchorDay ?? d, last))}`;
}

// ─── Quick entry: "EMI and months left" ─────────────────────────────────────────────

export interface QuickLoanInput {
  emi: number;
  /** Instalments still to pay (counting the next one) */
  left: number;
  /** Instalments already paid before this was tracked */
  paid?: number;
  /** When the next instalment is due, YYYY-MM-DD */
  nextEmiDate: string;
  /** Irregular instalments still to come; when given they replace `emi` and `left` */
  schedule?: ScheduleEntry[];
}

export interface QuickLoanFields {
  principal: number;
  tenureMonths: number;
  emiAmount: number;
  firstEmiDate: string;
  priorPaidCount: number;
  priorPaidAmount: number;
  customSchedule?: ScheduleEntry[];
  emiDay: number;
}

/**
 * Turns "EMI ₹3,600, 4 left, 2 already paid" into the fields a loan is stored with. No interest is
 * invented: the amount is just what is left plus what was paid, at the EMI.
 */
export function quickLoanFields(input: QuickLoanInput): QuickLoanFields {
  const paid = Math.max(0, Math.floor(input.paid ?? 0));
  if (input.schedule?.length) {
    const sorted = [...input.schedule].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0];
    return {
      principal: round2(sorted.reduce((s, e) => s + e.amount, 0)),
      tenureMonths: paid + sorted.length,
      emiAmount: first.amount,
      firstEmiDate: first.date,
      priorPaidCount: paid,
      priorPaidAmount: 0,
      customSchedule: sorted,
      emiDay: anchorDayOf(first.date),
    };
  }
  const emi = round2(input.emi);
  const tenure = paid + Math.floor(input.left);
  return {
    principal: round2(emi * tenure),
    tenureMonths: tenure,
    emiAmount: emi,
    // Shifted back so the instalment after `paid` falls on the date the user gave.
    firstEmiDate: shiftMonths(input.nextEmiDate, -paid, anchorDayOf(input.nextEmiDate)),
    priorPaidCount: paid,
    priorPaidAmount: round2(emi * paid),
    emiDay: anchorDayOf(input.nextEmiDate),
  };
}

export interface ParsedSchedule {
  entries: ScheduleEntry[];
  /** Lines that could not be read, with their 1-based line number */
  errors: { line: number; text: string }[];
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Reads one calendar day written as 2027-01-05, 05/01/2027, 05-01-27 or "5 Jan 2027" (day first for slashes). */
export function parseLooseDay(raw: string): string | null {
  const t = raw.trim().replace(/,/g, " ").replace(/\s+/g, " ");
  let y: number, m: number, d: number;
  let hit = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (hit) [y, m, d] = [+hit[1], +hit[2], +hit[3]];
  else if ((hit = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t))) [d, m, y] = [+hit[1], +hit[2], +hit[3] < 100 ? 2000 + +hit[3] : +hit[3]];
  else if ((hit = /^(\d{1,2}) ([A-Za-z]{3,9}) (\d{2}|\d{4})$/.exec(t))) [d, m, y] = [+hit[1], MONTHS[hit[2].slice(0, 3).toLowerCase()] ?? 0, +hit[3] < 100 ? 2000 + +hit[3] : +hit[3]];
  else return null;
  if (!m || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Reads pasted lines such as "5 Jan 2027  5,520.77" or "2027-01-05, 5520.77": a date, then the amount at the end. */
export function parseSchedule(text: string): ParsedSchedule {
  const entries: ScheduleEntry[] = [];
  const errors: ParsedSchedule["errors"] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const amountAtEnd = /(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/i.exec(line);
    const day = amountAtEnd ? parseLooseDay(line.slice(0, amountAtEnd.index).replace(/[\s,;|:\-–]+$/, "")) : null;
    const amount = amountAtEnd ? Number(amountAtEnd[1].replace(/,/g, "")) : NaN;
    if (!amountAtEnd || !day || !(amount > 0)) errors.push({ line: i + 1, text: line });
    else entries.push({ date: day, amount: round2(amount) });
  });
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return { entries, errors };
}

// ─── Instalment dates and progress ──────────────────────────────────────────────────

/** Date of the k-th instalment (0 = the first of the schedule). */
export function instalmentDate(loan: Pick<LoanShape, "firstEmiDate" | "customSchedule" | "emiDay">, k: number): string {
  return loan.customSchedule?.length ? loan.customSchedule[Math.min(k, loan.customSchedule.length - 1)].date : dueDateOf(loan.firstEmiDate, k, loan.emiDay);
}

export interface LoanProgress {
  paidCount: number;
  paidAmount: number;
  totalPayable: number;
  remainingAmount: number;
  remainingInstalments: number;
  /** 0 to 100, from the amount paid against the total payable */
  percentDone: number;
  /** Estimates from the schedule (the lender's own statement is the final word) */
  interestPaid: number;
  principalRepaid: number;
  outstandingPrincipal: number;
  totalInterest: number;
  /** Paid beyond what the schedule asks for so far (part-prepayments, or EMIs paid larger than planned) */
  extraPaid: number;
  /** How many rows of the schedule are done (the schedule dialog ticks these) */
  scheduledPaid: number;
  nextEmiDate?: string;
  payoffDate: string;
  closed: boolean;
}

/**
 * How far along a loan is. `paid` is what the saved transactions say (counted by the caller);
 * instalments paid before the loan was tracked here (`priorPaid*`) are added on top.
 */
export function loanProgress(loan: LoanShape, paid: { count: number; amount: number }): LoanProgress {
  const schedule = buildSchedule(loan);
  const custom = !!loan.customSchedule?.length;
  const priorCount = loan.priorPaidCount ?? 0;
  const priorAmount = loan.priorPaidAmount ?? 0;
  const rows = schedule.length;
  const linkedCount = Math.max(0, Math.floor(paid.count));
  const totalPayable = round2(schedule.reduce((s, x) => s + x.payment, 0));
  // An irregular schedule lists only the instalments still to come, so earlier payments sit outside it.
  const scheduledPaid = Math.min(custom ? linkedCount : priorCount + linkedCount, rows);
  const done = schedule.slice(0, scheduledPaid);
  const scheduledPaidAmount = round2(done.reduce((s, x) => s + x.payment, 0));
  const paidAmount = round2(paid.amount + priorAmount);
  const countedPaid = custom ? paid.amount : paidAmount;
  const closed = scheduledPaid >= rows && rows > 0;
  const extraPaid = Math.max(0, round2(countedPaid - scheduledPaidAmount));
  const interestPaid = round2(done.reduce((s, x) => s + x.interest, 0));
  const principalRepaid = round2(done.reduce((s, x) => s + x.principal, 0));
  return {
    paidCount: Math.min(loan.tenureMonths, priorCount + linkedCount),
    paidAmount,
    totalPayable,
    remainingAmount: closed ? 0 : Math.max(0, round2(totalPayable - countedPaid)),
    remainingInstalments: Math.max(0, rows - scheduledPaid),
    percentDone: totalPayable > 0 ? Math.min(100, Math.round((countedPaid / totalPayable) * 100)) : 0,
    interestPaid,
    principalRepaid,
    outstandingPrincipal: closed ? 0 : Math.max(0, round2(loan.principal - principalRepaid - extraPaid)),
    totalInterest: custom ? 0 : round2(totalPayable - loan.principal),
    extraPaid,
    scheduledPaid,
    nextEmiDate: closed ? undefined : schedule[scheduledPaid]?.date ?? instalmentDate(loan, scheduledPaid),
    payoffDate: custom ? loan.customSchedule![loan.customSchedule!.length - 1].date : dueDateOf(loan.firstEmiDate, loan.tenureMonths - 1, loan.emiDay),
    closed,
  };
}

/** True when the instalments recorded (plus any paid before tracking) cover the whole loan. */
export function loanIsFinished(loan: Pick<LoanShape, "tenureMonths" | "priorPaidCount" | "customSchedule">, linkedCount: number): boolean {
  if (loan.customSchedule?.length) return linkedCount >= loan.customSchedule.length;
  return linkedCount + (loan.priorPaidCount ?? 0) >= loan.tenureMonths;
}
