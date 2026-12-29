import { money } from "../utils/shortcuts";
import { type DayRange, resolvePeriod } from "./period";
import { dayText, MONTHS, periodsIn } from "../search/question";
import type { CalcRow } from "./spec";

/**
 * "How much did I send to Hari this year?" answered straight from the transactions. The model can't: it only sees totals per
 * month and category, no names, and then says there is no data.
 */
export interface PersonContext {
  today: Date;
  currency?: string;
}

const OUT = /\b(sent|send|sending|pay|paid|paying|gave|give|given|transfer(?:red)?|spent|spend|lent)\b/;
const IN = /\b(receive[ds]?|got|get|gotten|came|refund(?:ed)?|sent me|paid me|gave me)\b/;
/** Sums that need more than adding up are left to the calculation engine and the model. */
const OTHER_MATHS = /\b(average|avg|mean|per|percent|percentage|share|compare|compared|versus|vs|more than|less than|if i)\b|%/;
const WANTS_EACH = /\b(each|every|list|all|show|when|which|dates?|details?|separately|individual(?:ly)?)\b/;
const ASKS = /\b(how much|how many|total|list|show|when|what|which|did i|have i)\b/;
/** Where a name ends: "to hari shyam | in this year | show each". */
const NAME_ENDS = new Set(
  ("in on at for from to by with during since until till this last past previous prior year month week day days today yesterday so far and or show list " +
    "how much many what when which total each every all also i me my did have has the a an of is was were ever till now money rupees rs inr " +
    MONTHS.join(" ") + " jan feb mar apr jun jul aug sep sept oct nov dec").split(" "),
);
/** Words after "to" or "from" that are not somebody's name. */
const NOT_A_NAME = new Set(["date", "account", "accounts", "bank", "savings", "saving", "them", "him", "her", "someone", "anyone", "everyone", "people", "others", "it", "that", "myself", "work", "home"]);

const LIST_IF_FEW = 10;
const LIST_AT_MOST = 30;

const words = (s: string): string[] => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
const includesRun = (all: string[], run: string[]) => all.some((_, i) => run.every((w, k) => all[i + k] === w));

/** The words said as a name after "to" or "from". */
function namedIn(question: string[]): string[] {
  for (let i = 0; i < question.length; i++) {
    if (!["to", "from", "with", "by"].includes(question[i])) continue;
    const name: string[] = [];
    for (const w of question.slice(i + 1)) {
      if (NAME_ENDS.has(w) || /^\d+$/.test(w)) break;
      name.push(w);
    }
    if (name.length && !NOT_A_NAME.has(name[0])) return name;
  }
  return [];
}

const payments = (n: number) => `${n} ${n === 1 ? "payment" : "payments"}`;
const total = (rows: readonly CalcRow[]) => rows.reduce((sum, r) => sum + r.amount, 0);

/** The answer, or null when the question is not about somebody in the transactions. */
export function answerAboutPerson(question: string, rows: readonly CalcRow[], { today, currency }: PersonContext): string | null {
  const q = question.toLowerCase();
  if (!ASKS.test(q) || OTHER_MATHS.test(q) || !(OUT.test(q) || IN.test(q))) return null;

  const asked = words(question);
  const said = namedIn(asked);
  const categories = new Set(rows.map((r) => words(r.category).join(" ")));
  const known = [...new Set(rows.map((r) => r.merchant).filter((m): m is string => !!m))];
  // Whole words only: "Hari" is not "Hotel Harish". A name written in full counts anywhere in the question.
  const names = known.filter((name) => {
    const own = words(name);
    if (!own.length || categories.has(own.join(" "))) return false;
    return (said.length > 0 && said.every((w) => own.includes(w))) || (own.join("").length > 2 && includesRun(asked, own));
  });
  if (!names.length) {
    // Only for people: "sent to groceries" or "paid for food" is about a category, and that has its own answer.
    const isCategory = [...categories].some((c) => said.some((w) => c.split(" ").includes(w)));
    if (!said.length || isCategory || !/\b(sent|send|transfer(?:red)?|gave|give|receive[ds]?)\b/.test(q)) return null;
    return `I can't find the name “${said.join(" ")}” in your transactions. Check the spelling, or ask with the name as it appears there.`;
  }

  const period = periodsIn(question, today)[0] ?? null;
  const range: DayRange | null = period && resolvePeriod(period, today);
  if (period && !range) return null;
  const mine = rows.filter((r) => r.merchant && names.includes(r.merchant));
  const inside = range ? mine.filter((r) => r.date >= range.from && r.date <= range.to) : mine;
  const label = range?.label ?? "all your transactions of the last two years";
  const who = names.length === 1 ? names[0] : `“${said.join(" ")}”`;

  const wantsIn = IN.test(q);
  const wantsOut = OUT.test(q.replace(/\b(sent|paid|gave) me\b/g, ""));
  const sent = inside.filter((r) => r.type === "expense");
  const got = inside.filter((r) => r.type === "income");
  const main = wantsIn && !wantsOut ? got : sent;
  const other = main === sent ? got : sent;
  const line = (list: readonly CalcRow[], also: boolean) =>
    `You ${also ? "also " : ""}${list === sent ? "sent" : "received"} ${money(total(list), currency)} ${list === sent ? "to" : "from"} ${who}`;

  if (!main.length && !other.length) {
    const latest = mine.map((r) => r.date).sort().at(-1);
    return `Nothing with ${who} in ${label}.${latest ? ` The latest one is from ${dayText(latest)}.` : ""}`;
  }
  const out = [`${line(main, false)} (${label}, ${payments(main.length)}).`];
  if (other.length) out.push(`${line(other, true)} (${payments(other.length)}).`);
  if (names.length > 1) {
    out.push("");
    for (const name of names) {
      const own = main.filter((r) => r.merchant === name);
      if (own.length) out.push(`${name}: ${money(total(own), currency)}, ${payments(own.length)}`);
    }
  }
  if (main.length > 1 && (main.length <= LIST_IF_FEW || WANTS_EACH.test(q))) {
    const newest = [...main].sort((a, b) => b.date.localeCompare(a.date));
    out.push("", ...newest.slice(0, LIST_AT_MOST).map((r) => `${dayText(r.date)}: ${money(r.amount, currency)}${names.length > 1 ? `, ${r.merchant}` : ""}`));
    if (newest.length > LIST_AT_MOST) out.push(`and ${newest.length - LIST_AT_MOST} more`);
  }
  return out.join("\n");
}
