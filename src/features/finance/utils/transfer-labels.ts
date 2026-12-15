// Person-to-person payments in a bank statement say only a name, never what they were for. These helpers
// pick them out, group them by person, and read the label the user chooses for each person. Pure code, no
// imports (Cypress loads this file directly).

export interface LabelRow {
  counterParty: string;
  type: "income" | "expense" | "self";
  amount: number;
  /** The category the importer would give it by keywords (without the user's labels) */
  category: string;
}

/** True when the payee looks like a person: one to three plain words, nothing the keywords recognised, not cash. */
export function looksLikePerson(row: LabelRow): boolean {
  if (row.type === "self") return false;
  if (row.category !== "Other" && row.category !== "Other Income") return false;
  const name = row.counterParty.trim();
  // "ATM cash" (the importer strips the "ATM" and leaves "Cash") and its fallback names are not people.
  if (name.length < 3 || /^atm\b/i.test(name) || /^(cash|sbi transaction|unknown|bank transaction)$/i.test(name)) return false;
  const words = name.split(/\s+/);
  if (words.length > 3) return false;
  return words.every((w) => /^[A-Za-z.'-]+$/.test(w));
}

/** The key people are grouped and remembered by: lower case, single spaces. */
export const personKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export interface PersonGroup {
  key: string;
  person: string;
  count: number;
  /** Total of the payments to this person */
  out: number;
  /** Total of the payments from this person */
  in: number;
  /** Positions of this person's rows in the list given */
  rows: number[];
}

/** Groups the person-like rows by name, the people with the most money moving first. */
export function groupPeople(rows: LabelRow[]): PersonGroup[] {
  const groups = new Map<string, PersonGroup>();
  rows.forEach((row, index) => {
    if (!looksLikePerson(row)) return;
    const key = personKey(row.counterParty);
    const g = groups.get(key) ?? { key, person: row.counterParty.trim(), count: 0, out: 0, in: 0, rows: [] };
    g.count += 1;
    if (row.type === "income") g.in += row.amount;
    else g.out += row.amount;
    g.rows.push(index);
    groups.set(key, g);
  });
  const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
  return [...groups.values()]
    .map((g) => ({ ...g, out: round2(g.out), in: round2(g.in) }))
    .sort((a, b) => b.out + b.in - (a.out + a.in) || a.person.localeCompare(b.person));
}

/** What the user chose for a person: a category, a loan the payments belong to, or a person they owe or are owed by. */
export type LabelChoice = { kind: "category"; category: string } | { kind: "loan"; id: string } | { kind: "debt"; id: string };

export const NO_LABEL = "none";

export const choiceValue = (c: LabelChoice) => (c.kind === "category" ? `cat:${c.category}` : `${c.kind}:${c.id}`);

export function parseChoice(value: string | undefined): LabelChoice | null {
  if (!value || value === NO_LABEL) return null;
  const at = value.indexOf(":");
  if (at < 0) return null;
  const kind = value.slice(0, at);
  const rest = value.slice(at + 1);
  if (!rest) return null;
  if (kind === "cat") return { kind: "category", category: rest };
  if (kind === "loan") return { kind: "loan", id: rest };
  if (kind === "debt") return { kind: "debt", id: rest };
  return null;
}

export interface DebtRef {
  id: string;
  direction: "owed_to_me" | "i_owe";
}

export interface LabelResult {
  category?: string;
  loanId?: string;
  debtId?: string;
}

/**
 * What a choice does to one row. A loan only takes money going out; a debt only takes the right
 * direction (money in from someone who owes you, money out to someone you owe). A mismatch changes
 * nothing, so a payment is never linked the wrong way round.
 */
export function applyChoice(choice: LabelChoice | null, row: Pick<LabelRow, "type">, debts: DebtRef[]): LabelResult {
  if (!choice || row.type === "self") return {};
  if (choice.kind === "category") return { category: choice.category };
  if (choice.kind === "loan") return row.type === "expense" ? { category: "EMI & Loans", loanId: choice.id } : {};
  const debt = debts.find((d) => d.id === choice.id);
  if (!debt) return {};
  if (debt.direction === "owed_to_me" && row.type === "income") return { category: "Reimbursement", debtId: debt.id };
  if (debt.direction === "i_owe" && row.type === "expense") return { category: "EMI & Loans", debtId: debt.id };
  return {};
}
