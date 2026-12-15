/**
 * public/parsers/sbi.parser.js
 *
 * State Bank of India "Statement of Account" PDF (YONO / net banking) parser.
 * ES module, imported dynamically by statement-parser.worker.ts.
 *
 * The statement is a table: Txn Date | Value Date | Description | Ref No./Cheque No. | Debit | Credit | Balance.
 * Empty cells print as "-", so which of Debit and Credit holds the amount says which way the money went
 * (and the change in the running balance is used to double-check it).
 *
 * A description wraps over several lines:
 *   DEP TFR                                   <- the transaction type, printed ABOVE the date line
 *   15/01/2026 15/01/2026 - - 62,000.00 62,003.00
 *   UPI/CR/601575476794/ANBU                  <- the narration, cut at a fixed width, even mid-word
 *   CHE/CNRB/wolf813260/SIP
 *   0097735162098 AT 63718 SME                <- the branch that handled it, then its town
 *   TIRUVALLUR
 * so fragments of a UPI narration are joined without spaces. The last page ends with a "Statement
 * Summary" (counts and totals) that `summarize` reads, so the app can check it read everything.
 *
 * Contract:
 *   detect(lines)    -> boolean
 *   parse(lines)     -> ParsedRow[]   (rows carry `balance` and `flow`: "debit" | "credit")
 *   summarize(lines) -> { drCount, crCount, totalDebits, totalCredits, closingBalance, broughtForward } | null
 */

const DATE_ROW_RE = /^(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})\s*(.*)$/;
// inline description (optional), ref, debit, credit, balance: an empty cell is "-"
const CELLS_RE = /^(.*?)\s*(\S+)\s+(-|[\d,]+\.\d{2})\s+(-|[\d,]+\.\d{2})\s+([\d,]+\.\d{2})(?:\s*(?:CR|DR))?$/;
const TYPE_LEAD_RE = /^([A-Z]{2,5}\s[A-Z]{2,5})(?:\s+(.*))?$/;
const BRANCH_TAIL_RE = /\bAT\s+\d{3,6}\s+[A-Z]/;
const NOISE_RE = /^(Balance|Page no\.?\s*\d*|Txn Date|Value Date|Description|Debit|Credit|Ref No\.?.*)$/i;
const SUMMARY_RE = /^Statement Summary/i;
const TITLE_RE = /^(Mr|Mrs|Ms|Miss|Dr|Shri|Smt|Sri)\.?$/i;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const money = (s) => parseFloat(s.replace(/,/g, ""));

// ─── detect ───────────────────────────────────────────────────────────────────

export function detect(lines) {
  // The bank's name and the title are on the second page, so look through the whole text, not just its start.
  return lines.some((l) => /State Bank of India/i.test(l)) && lines.some((l) => /STATEMENT OF ACCOUNT/i.test(l)) && lines.some((l) => DATE_ROW_RE.test(l));
}

// ─── helpers ──────────────────────────────────────────────────────────────────

/** The account holder's name from the page header, without spaces or a title (for spotting transfers to yourself). */
function holderName(lines) {
  for (const l of lines.slice(0, 40)) {
    const words = l.trim().split(/\s+/);
    if (words.length >= 2 && words.length <= 5 && TITLE_RE.test(words[0])) {
      return words
        .slice(1)
        .join("")
        .toLowerCase()
        .replace(/[^a-z]/g, "");
    }
  }
  return "";
}

/** Joins the wrapped pieces of a description. UPI narrations are cut mid-word, so they are joined without spaces. */
function joinNarration(parts) {
  const clean = parts.map((p) => p.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  const upi = /^UPI\//i.test(clean[0]);
  if (!upi) return clean.join(" ");
  // A title before a name keeps its space ("Mr" + "Suriy" is "Mr Suriy", not "MrSuriy").
  return clean.reduce((acc, part) => (acc ? acc + (/\/(Mr|Mrs|Ms|Dr|Shri|Smt)$/i.test(acc) || /\s(Mr|Mrs|Ms|Dr|Shri|Smt)$/i.test(acc) ? " " : "") + part : part), "");
}

function counterpartyOf(typeLead, narration) {
  if (/^UPI\//i.test(narration)) {
    const f = narration.split("/");
    const name = (f[3] || "").trim();
    return { name: name || (f[5] || "").trim() || "UPI", note: (f[6] || "").trim(), ref: f[2] || "" };
  }
  if (/ATM/i.test(typeLead) || /^ATM/i.test(narration)) return { name: "ATM cash", note: "", ref: "" };
  const cleaned = narration.replace(/\s+/g, " ").trim();
  // A line made only of reference numbers and dates says nothing about who it was: use its type instead.
  const readable = cleaned.split(/[^A-Za-z]+/).some((w) => w.length >= 4);
  return { name: ((readable && cleaned) || typeLead || "SBI transaction").slice(0, 60), note: "", ref: "" };
}

function formatDate(dmy) {
  const [dd, mm, yyyy] = dmy.split("/");
  return `${dd} ${MONTHS[parseInt(mm, 10) - 1]}, ${yyyy}`;
}

// ─── parse ────────────────────────────────────────────────────────────────────

export function parse(lines) {
  const end = lines.findIndex((l) => SUMMARY_RE.test(l.trim()));
  const body = (end === -1 ? lines : lines.slice(0, end)).map((l) => l.trim());
  const holder = holderName(lines);

  // Where each transaction's date line is.
  const starts = [];
  body.forEach((l, i) => {
    if (DATE_ROW_RE.test(l)) starts.push(i);
  });

  const rows = [];
  let previousBalance = null;

  starts.forEach((i, k) => {
    const m = DATE_ROW_RE.exec(body[i]);
    const cells = CELLS_RE.exec(m[3]);
    if (!cells) return;
    const [, inline, ref, debitCell, creditCell, balanceCell] = cells;
    const debit = debitCell === "-" ? 0 : money(debitCell);
    const credit = creditCell === "-" ? 0 : money(creditCell);
    if ((debit > 0) === (credit > 0)) return; // neither or both: not a row we can read
    const balance = money(balanceCell);

    // The type sits on the line above the date line; the narration continues below until the next row's type line.
    const nextStart = k + 1 < starts.length ? starts[k + 1] : body.length;
    let typeLead = "";
    let leadRest = "";
    const above = body[i - 1];
    if (i > 0 && above && !DATE_ROW_RE.test(above) && !NOISE_RE.test(above) && (k === 0 || i - 1 > starts[k - 1])) {
      const t = TYPE_LEAD_RE.exec(above);
      if (t) {
        typeLead = t[1];
        leadRest = t[2] || "";
      }
    }
    // The line right before the next date line is that row's type line, so it is not part of this narration.
    const nextAbove = body[nextStart - 1];
    const nextHasLead = k + 1 < starts.length && nextAbove && TYPE_LEAD_RE.test(nextAbove) && !DATE_ROW_RE.test(nextAbove) && nextStart - 1 > i;
    const tailEnd = nextHasLead ? nextStart - 1 : nextStart;
    const pieces = [leadRest, inline];
    for (let j = i + 1; j < tailEnd; j++) {
      const l = body[j];
      if (!l || NOISE_RE.test(l)) continue;
      if (BRANCH_TAIL_RE.test(l)) break; // the branch and town printed after the narration
      pieces.push(l);
    }
    const narration = joinNarration(pieces);
    const who = counterpartyOf(typeLead, narration);

    // Which way the money went: the cell it is in, double-checked against the running balance.
    let flow = debit > 0 ? "debit" : "credit";
    if (previousBalance !== null) {
      const delta = Math.round((balance - previousBalance) * 100) / 100;
      const amount = debit > 0 ? debit : credit;
      if (Math.abs(delta - amount) < 0.011 && flow === "debit") flow = "credit";
      else if (Math.abs(delta + amount) < 0.011 && flow === "credit") flow = "debit";
    }
    previousBalance = balance;

    // Money moved between the user's own accounts: the bank's truncated version of the holder's name, or the note "self".
    const lettersOnly = who.name.toLowerCase().replace(/[^a-z]/g, "");
    const isSelf = who.note.toLowerCase() === "self" || (holder.length >= 6 && lettersOnly.length >= 6 && holder.startsWith(lettersOnly));

    rows.push({
      date: formatDate(m[1]),
      time: "12:00 AM",
      details: [typeLead, narration].filter(Boolean).join(" "),
      counterParty: who.name,
      type: isSelf ? "self" : flow === "debit" ? "expense" : "income",
      flow,
      amount: debit > 0 ? debit : credit,
      refId: who.ref || (ref !== "-" ? ref : ""),
      bank: "State Bank of India",
      balance,
    });
  });

  return rows;
}

// ─── summarize ────────────────────────────────────────────────────────────────

/**
 * The statement's own counts and totals, printed at the end. The app compares them with what was read,
 * so a missed or doubled row shows up before anything is saved.
 */
export function summarize(lines) {
  const at = lines.findIndex((l) => SUMMARY_RE.test(l.trim()));
  if (at === -1) return null;
  const tail = [];
  for (const l of lines.slice(at + 1)) {
    if (/Please do not share|computer generated/i.test(l)) break;
    tail.push(l.trim());
  }
  const text = tail.join(" ");
  const first = /(\d[\d,]*\.\d{2})\s*(CR|DR)\s+(\d+)\s+(\d+)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/.exec(text);
  if (!first) return null;
  const closing = /([\d,]+\.\d{2})\s*(CR|DR)\s*$/.exec(text);
  return {
    broughtForward: money(first[1]),
    drCount: parseInt(first[3], 10),
    crCount: parseInt(first[4], 10),
    totalDebits: money(first[5]),
    totalCredits: money(first[6]),
    closingBalance: closing ? money(closing[1]) : null,
  };
}
