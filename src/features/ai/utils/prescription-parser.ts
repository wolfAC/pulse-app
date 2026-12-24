/**
 * Reads the medicines out of the text of a PRINTED prescription (the OCR text of a photo). Plain code,
 * no model: it looks for lines that start like a medicine ("1. Tab Metformin 500 mg 1-0-1 after food
 * x 30 days"), takes the name, the dose and unit, and how often, and keeps what the app cannot model
 * (three times a day, after food, for how long) in a note. Handwriting cannot be read this way, so a
 * photo with no medicine lines is reported as such and nothing is guessed.
 */

export type MedicineFrequency = "daily" | "twice_daily" | "weekly";

export interface PrescribedMedicine {
  name: string;
  /** The number part of the dose ("500"), when one was printed. */
  dose?: string;
  unit?: string;
  frequency: MedicineFrequency;
  /** What the three frequencies cannot say: "3 times a day · After food · For 5 days". */
  notes?: string;
}

export interface PrescriptionRead {
  medicines: PrescribedMedicine[];
  /** True when the text is mostly broken words, which is what handwriting or a blurry photo gives. */
  garbled: boolean;
}

const FORMS = "tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syp|syr|syrup|susp|suspension|inj|injection|drops|drop|oint|ointment|cream|gel|lotion|spray|sachet|powder|inhaler";
const UNITS = "mg|mcg|µg|ug|g|ml|iu|%";
const DOSE = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})(?![a-z])`, "i");
const COMPOUND_DOSE = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*\\/\\s*(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})(?![a-z])`, "i");
const COMPOUND_PLUS = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})\\s*\\+\\s*(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})(?![a-z])`, "i");
const SLOTS = /(?<![\d/])([0-3]|½|1\/2)\s*[-–—]{1,2}\s*([0-3]|½|1\/2)\s*[-–—]{1,2}\s*([0-3]|½|1\/2)(?:\s*[-–—]{1,2}\s*([0-3]|½|1\/2))?(?![\d/])/;
/** "1." / "1)" / a bullet, or a bare "1 " in front of a capitalised name ("1 QTRIPIL SR 400 MG") but not "3 Days". */
const NUMBERING = /^\s*(?:\d{1,2}\s*[.)]\s+|[-•*]\s+|\d{1,2}\s+(?=[A-Z][A-Za-z]{2,})(?![Dd]ays?\b|[Ww]eeks?\b|[Mm]onths?\b|[Hh]ours?\b))/;
/** "8 hourly", "every 6 hours", "q8h". */
const HOURLY = /\b(\d{1,2})\s*-?\s*hourly\b|\bevery\s+(\d{1,2})\s*(?:hours?|hrs?)\b|\bq\.?(\d{1,2})\s*h\b/i;
/** The table heads of printed prescriptions: "Medicine Name | Duration | Dosages | Instructions". */
const TABLE_HEAD_WORDS = /\bmedicines?\b|\bdrug\s+name\b|\bdoses?\b|\bdosages?\b|\bstrength\b|\bfrequency\b|\bduration\b|\binstructions?\b|\btiming\b|\bqty\b/gi;
/** Where a medicine table or list ends. */
const TABLE_END = /^\s*(?:advice|follow\s?-?\s?ups?|next\s+visit|thank\s+you|electronically|generated\s+on|powered\s+by|signature|signed)\b/i;
/** "Morning Afternoon Night" under a 1-0-1 cell: a label, not a direction. */
const SLOT_LABELS = /^\s*morning\s+afternoon\s+(?:evening\s+)?night\s*$/i;
/** A wide gap before the next numbered item or label: two columns of the page read onto one line. */
const COLUMN_GAP = /\s{3,}(?=\d{1,2}\s*[.)]\s*\S|[A-Z][A-Za-z ]{2,20}:|\d+(?:[./]\d+)?\s*(?:tablets?|tabs?|capsules?|caps?|ml|tsp|tbsp|drops?|puffs?)\b)/;
/** Sentences that start with a verb, never a medicine's name ("Take 1-0-1 after food"). */
const DIRECTION_VERB = /^\s*(?:take|use|apply|give|dose|sig|inject|instil|put|rub|repeat|then|once|twice|thrice|daily|tsp|tbsp|ml|spoons?|drops?)\b/i;
/** A cell that starts with a direction, never a medicine's name. */
const INSTRUCTION_START = /^\s*(?:after|before|with|at|in|on|every|for|x|then|timing)\b/i;
const FORM_START = new RegExp(`^\\s*(?:(?:\\d{1,2}\\s*[.)]|[-•*])\\s*)?(?:${FORMS})\\b\\.?\\s*`, "i");
/** Lines about the doctor, the patient or the paper, never a medicine. */
const NOT_A_MEDICINE = /\b(?:dr|doctor|mbbs|md|ms|reg|regn|registration|clinic|hospital|centre|center|address|phone|mobile|tel|email|name|age|sex|gender|date|patient|weight|bp|pulse|temp|diagnosis|advice|follow\s?up|review|signature|stamp|rx|investigation|allergy|complaints?)\b\s*[:.]/i;

const WORD_NUMBERS: Record<string, string> = { "½": "0.5", "1/2": "0.5" };

const SCHEDULE_WORDS: [RegExp, { frequency: MedicineFrequency; note?: string }][] = [
  [/\b(?:weekly|once\s+(?:a|per|every)\s+week|1\s*\/\s*week|once\s+weekly)\b/i, { frequency: "weekly" }],
  [/\b(?:qid|q\.i\.d|four\s+times(?:\s+(?:a|per)\s+day|\s+daily)?|4\s*(?:x|times)\s*(?:a\s*)?(?:day|daily))\b/i, { frequency: "daily", note: "4 times a day" }],
  [/\b(?:tds|t\.d\.s|tid|t\.i\.d|thrice(?:\s+(?:a\s+day|daily))?|three\s+times(?:\s+(?:a|per)\s+day|\s+daily)?|3\s*(?:x|times)\s*(?:a\s*)?(?:day|daily))\b/i, { frequency: "daily", note: "3 times a day" }],
  [/\b(?:bd|b\.d|bid|b\.i\.d|twice(?:\s+(?:a|per)\s+day|\s+daily)?|two\s+times(?:\s+(?:a|per)\s+day)?|2\s*(?:x|times)\s*(?:a\s*)?(?:day|daily))\b/i, { frequency: "twice_daily" }],
  [/\b(?:sos|s\.o\.s|prn|p\.r\.n|if\s+(?:needed|required)|as\s+(?:needed|required)|when\s+(?:needed|required))\b/i, { frequency: "daily", note: "Only when needed" }],
  [/\b(?:od|o\.d|qd|once\s+(?:a|per)\s+day|once\s+daily|daily|every\s+day|hs|h\.s|at\s+(?:night|bedtime)|bedtime)\b/i, { frequency: "daily" }],
];

const TIMING: [RegExp, string][] = [
  [/\b(?:after|post)\s*(?:food|meals?|breakfast|lunch|dinner)\b|\bpc\b/i, "After food"],
  [/\b(?:before|pre)\s*(?:food|meals?|breakfast|lunch|dinner)\b|\bac\b/i, "Before food"],
  [/\bwith\s+(?:food|meals?|milk|water)\b/i, "With food"],
  [/\bempty\s+stomach\b/i, "On an empty stomach"],
  [/\b(?:at\s+(?:night|bedtime)|bedtime|hs)\b/i, "At bedtime"],
  [/\b(?:in\s+the\s+)?morning\b/i, "In the morning"],
];

const DURATION = /(?:\bx\s*|\bfor\s+|\bfor\s*x\s*|[×]\s*)(\d{1,3})\s*(days?|d|weeks?|wks?|months?|mos?)\b/i;
/** A bare "2 week(s)", "3 day(s)" or "- 6 Months" in a table cell. Only read on a line that is already a medicine. */
const DURATION_LOOSE = /(?:^|[^\d])(\d{1,3})\s*(days?|weeks?|months?)(?:\s*\(s\))?(?![a-z])/i;
const FORM_ANYWHERE = new RegExp(`\\b(?:${FORMS})\\b`, "i");

/** Lower-case each word and capitalise the first letter: "METFORMIN HCL" becomes "Metformin Hcl". */
function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-ÿ])/g, (_, edge: string, letter: string) => edge + letter.toUpperCase());
}

/** Words that end a medicine's name: a number, a unit, a schedule, or a direction. */
const NAME_STOP = new RegExp(
  `^(?:\\d|[-–—]|(?:${UNITS})$|od$|bd$|bid$|tds$|tid$|qid$|sos$|prn$|hs$|x$|for$|after$|before$|with$|at$|in$|daily$|twice$|thrice$|once$|morning$|night$|every$)`,
  "i",
);

function readName(entry: string): string | null {
  const withoutLead = entry.replace(FORM_START, "").replace(NUMBERING, "").trim();
  const words = withoutLead.split(/\s+/);
  const kept: string[] = [];
  const letters = () => kept.join("").replace(/[^A-Za-z]/g, "").length;
  for (const word of words) {
    const clean = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    if (!clean) continue;
    // "P 125 DT": a name too short to stand alone keeps its number and the word after it.
    const shortSoFar = kept.length > 0 && letters() < 3 && /^\d+$/.test(clean);
    if (kept.length > 0 && !shortSoFar && NAME_STOP.test(clean)) break;
    if (kept.length === 0 && /^\d/.test(clean)) return null;
    kept.push(clean);
    if (kept.length === 4 || word.endsWith(":")) break;
  }
  const name = kept.join(" ").replace(/\.+$/, "");
  return name.replace(/[^A-Za-z]/g, "").length >= 3 ? titleCase(name) : null;
}

interface Schedule {
  frequency: MedicineFrequency;
  notes: string[];
  /** True when the text said how often; false when "daily" is only the default. */
  known: boolean;
}

function readSchedule(entry: string): Schedule {
  const hourly = HOURLY.exec(entry);
  const hours = hourly ? Number(hourly[1] ?? hourly[2] ?? hourly[3]) : 0;
  const slots = SLOTS.exec(entry);
  if (slots) {
    const amounts = slots.slice(1, 5).filter((s): s is string => s !== undefined);
    const taken = amounts.filter((s) => s !== "0").length;
    const notes: string[] = [];
    if (taken >= 3) notes.push(`${taken} times a day`);
    const half = amounts.some((s) => WORD_NUMBERS[s]);
    if (half) notes.push("Half a tablet at a time");
    if (hours) notes.push(`Every ${hours} hours`);
    return { frequency: taken === 2 ? "twice_daily" : "daily", notes, known: true };
  }
  if (hours > 0) {
    const perDay = 24 / hours;
    const notes: string[] = [];
    if (Number.isInteger(perDay) && perDay >= 3) notes.push(`${perDay} times a day`);
    notes.push(`Every ${hours} hours`);
    return { frequency: perDay === 2 ? "twice_daily" : "daily", notes, known: true };
  }
  for (const [pattern, result] of SCHEDULE_WORDS) {
    if (pattern.test(entry)) return { frequency: result.frequency, notes: result.note ? [result.note] : [], known: true };
  }
  return { frequency: "daily", notes: [], known: false };
}

function readNotes(entry: string, scheduleNotes: string[], compound: string | null, generic?: string): string | undefined {
  const notes = [...scheduleNotes];
  if (compound) notes.push(compound);
  for (const [pattern, text] of TIMING) {
    // "HS" and "bedtime" already mean the daily dose; the note is still useful.
    if (pattern.test(entry) && !notes.includes(text)) notes.push(text);
  }
  const duration = DURATION.exec(entry) ?? DURATION_LOOSE.exec(entry);
  if (duration) {
    const n = Number(duration[1]);
    const unit = duration[2].toLowerCase();
    const word = unit.startsWith("d") ? "day" : unit.startsWith("w") ? "week" : "month";
    notes.push(`For ${n} ${word}${n === 1 ? "" : "s"}`);
  }
  if (generic) notes.push(`Generic: ${generic}`);
  const text = notes.join(" · ").slice(0, 100);
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : undefined;
}

const hasDirections = (line: string) => SLOTS.test(line) || HOURLY.test(line) || SCHEDULE_WORDS.some(([p]) => p.test(line));
const isBare = (line: string) => !hasDirections(line) && !DURATION_LOOSE.test(line);
/** True when the entry shows anything that only a medicine has: a form, a dose, how often, or for how long. */
const hasEvidence = (entry: string) => FORM_ANYWHERE.test(entry) || DOSE.test(entry) || hasDirections(entry) || DURATION_LOOSE.test(entry);
/** True when the line is the head row of a medicine table: two or more of its column names. */
const isTableHead = (line: string) => line.length < 100 && new Set((line.match(TABLE_HEAD_WORDS) ?? []).map((w) => w.toLowerCase())).size >= 2;

interface Entry {
  text: string;
  numbered: boolean;
  /** True when the line was read as a row of a medicine table: that alone is enough to show it is a medicine. */
  row?: boolean;
  /** The generic name printed on its own line next to a brand ("Sodium valproate 500 MG" above "VALPARIN CHRONO"). */
  generic?: string;
}

/**
 * Splits the text into one block per medicine: a numbered or "Tab ..." line, a row of a medicine table, or a
 * brand line that carries the dose and schedule, plus the directions printed on the line right below it.
 * A direction attaches only to the entry on the line directly above (and never a line that starts with its own
 * item number), so a column of schedules read after a column of names, or a line the reader lost, never puts a
 * dose on the wrong medicine. Two columns read onto one line are split first.
 */
function toEntries(text: string): Entry[] {
  const entries: Entry[] = [];
  let inTable = false;
  let rowStreak = 0;
  /** How many lines ago the last entry (or its direction) was; a direction attaches only at 0. */
  let gap = Number.POSITIVE_INFINITY;
  for (const rawLine of text.split(/\r?\n/)) {
    const startGap = gap;
    let used = false;
    let ended = false;
    for (const raw of rawLine.split(COLUMN_GAP)) {
      const line = raw.replace(/\s+/g, " ").trim();
      if (!line) continue;
      if (TABLE_END.test(line)) {
        inTable = false;
        rowStreak = 0;
        ended = true;
        continue;
      }
      if (isTableHead(line)) {
        inTable = true;
        ended = true;
        continue;
      }
      if (SLOT_LABELS.test(line)) {
        used ||= startGap === 0 && entries.length > 0; // a label under a row does not break the chain
        continue;
      }
      if (NOT_A_MEDICINE.test(line) && !FORM_START.test(line)) continue;
      const numbered = NUMBERING.test(line);
      const body = line.replace(NUMBERING, "");
      const nameLike = /^[A-Za-z]{3}/.test(body) && !INSTRUCTION_START.test(body) && !DIRECTION_VERB.test(body);
      const hasDoseAndName = DOSE.test(line) && /[A-Za-z]{4,}/.test(line.replace(DOSE, ""));
      // A table row: a name and a 1-0-1 (even when the header band was not read), or, once a table is known, an
      // upper-case name with a number after it ("MACTOTAL 1 2 spoons ...") or a duration.
      const slotRow = nameLike && SLOTS.test(line) && (inTable || numbered || /^[A-Za-z]{4}/.test(body));
      const tableRow = inTable && nameLike && (DURATION_LOOSE.test(line) || (/^[A-Z][A-Z0-9-]{3,}\b/.test(body) && /\d/.test(body)));
      const isRow = nameLike && ((hasDoseAndName && hasDirections(line)) || slotRow || tableRow);
      if (slotRow && !numbered && !inTable && ++rowStreak >= 2) inTable = true;
      const startsEntry = (numbered && nameLike) || FORM_START.test(line);
      const prev = entries[entries.length - 1];
      if (startsEntry || isRow) {
        if (!startsEntry && prev?.numbered && startGap === 0 && isBare(prev.text)) {
          // "2 Sodium valproate 500 MG" then "VALPARIN CHRONO 500MG TABLET 0-0-1": one medicine, the brand is its name.
          entries[entries.length - 1] = { text: line, numbered: false, row: isRow, generic: prev.text.replace(NUMBERING, "").trim() };
        } else {
          entries.push({ text: line, numbered, row: isRow });
        }
        used = true;
      } else if (prev && !numbered && startGap === 0 && prev.text.length < 400) {
        // A continuation: "1-0-1 after food x 30 days" on the line under the medicine's name.
        const looksLikeDirections = hasDirections(line) || TIMING.some(([p]) => p.test(line)) || DURATION.test(line);
        if (looksLikeDirections && line.length < 80) {
          prev.text += ` ${line}`;
          used = true;
        } else if (inTable && !prev.generic && !DOSE.test(prev.text) && /^[A-Z][a-z]{3,}(?: [A-Za-z]{3,})?$/.test(line)) {
          prev.generic = line; // "Paracetamol" printed small under "DOLO"
          used = true;
        }
      }
    }
    gap = ended ? Number.POSITIVE_INFINITY : used ? 0 : startGap + 1;
  }
  return entries.filter((e) => e.row || hasEvidence(e.text));
}

/** True when the text is mostly pieces that are not words, as with handwriting or a blurred photo. */
export function looksGarbled(text: string): boolean {
  const tokens = text.split(/\s+/).map((t) => t.replace(/[^A-Za-z]/g, "")).filter((t) => t.length >= 3);
  if (tokens.length < 6) return tokens.length < 3;
  const broken = tokens.filter((t) => !/[aeiouy]/i.test(t) || /(.)\1\1/.test(t)).length;
  return broken / tokens.length > 0.4;
}

const GLOBAL_DOSE = new RegExp(DOSE.source, "gi");
const GLOBAL_COMPOUND = new RegExp(COMPOUND_DOSE.source, "gi");

interface ReadMedicine extends PrescribedMedicine {
  /** True when the text said how often (so "daily" is not just the default). */
  scheduled: boolean;
}

function readMedicines(rawText: string): ReadMedicine[] {
  // "(O--O--O)": the letter O printed for a dose, three times a day.
  const text = rawText.replace(/\b[Oo]\s*-{1,2}\s*[Oo]\s*-{1,2}\s*[Oo]\b/g, "1-1-1");
  const medicines: ReadMedicine[] = [];
  for (const { text: entry, generic } of toEntries(text)) {
    const name = readName(entry);
    if (!name) continue;
    const compound = COMPOUND_DOSE.exec(entry);
    const plus = compound ? null : COMPOUND_PLUS.exec(entry);
    const dose = compound ?? DOSE.exec(entry);
    const schedule = readSchedule(entry.replace(GLOBAL_DOSE, " ").replace(GLOBAL_COMPOUND, " "));
    const compoundNote = compound
      ? `${compound[1]}/${compound[2]} ${compound[3].toLowerCase()}`
      : plus
        ? `${plus[1]} ${plus[2].toLowerCase()} + ${plus[3]} ${plus[4].toLowerCase()}`
        : null;
    const medicine: ReadMedicine = {
      name,
      dose: dose ? dose[1].replace(",", ".") : undefined,
      unit: dose ? (compound ? compound[3] : dose[2]).toLowerCase().replace("µg", "mcg").replace("ug", "mcg") : undefined,
      frequency: schedule.frequency,
      notes: readNotes(entry, schedule.notes, compoundNote, generic),
      scheduled: schedule.known,
    };
    const same = medicines.find((m) => sameMedicine(m, medicine));
    if (same) continue;
    medicines.push(medicine);
    if (medicines.length === 12) break;
  }
  return medicines;
}

/** The longest word of the name, letters only: "Loan Enzoflam" and "Bone Enzoflam" are one medicine, whichever pass read them. */
const nameKey = (name: string) =>
  name
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .reduce((best, w) => (w.length > best.length ? w : best), "");
/** Same name, and the same dose unless one of them has none. */
const sameMedicine = (a: PrescribedMedicine, b: PrescribedMedicine) =>
  closeNames(nameKey(a.name), nameKey(b.name)) && (!a.dose || !b.dose || a.dose === b.dose);

/** The same word, or a word of 5 letters or more with one letter misread, added or lost ("solvin" and "solin"). */
function closeNames(a: string, b: string): boolean {
  if (a === b) return a !== "";
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

/** One medicine from two reads of it: each field comes from the read that had it. */
function combine(a: ReadMedicine, b: ReadMedicine): ReadMedicine {
  const from = a.scheduled || !b.scheduled ? a : b;
  const withDose = a.dose ? a : b;
  return {
    name: a.name,
    dose: withDose.dose,
    unit: withDose.unit,
    frequency: from.frequency,
    notes: (a.notes?.length ?? 0) >= (b.notes?.length ?? 0) ? a.notes : b.notes,
    scheduled: a.scheduled || b.scheduled,
  };
}

/**
 * Reads the same photo's text from more than one pass (see `readBillText`, `{ passes: 2 }`) and joins them: a
 * medicine either pass found is kept, and where both found it the fuller read wins. This is what catches a row
 * one pass lost.
 */
export function parsePrescriptionPasses(texts: string[]): PrescriptionRead {
  const reads = texts.map(readMedicines).sort((a, b) => b.length - a.length);
  const merged: ReadMedicine[] = [];
  for (const list of reads) {
    for (const m of list) {
      const at = merged.findIndex((x) => sameMedicine(x, m));
      if (at === -1) merged.push(m);
      else merged[at] = combine(merged[at], m);
    }
  }
  const medicines = merged.slice(0, 12).map(({ scheduled: _scheduled, ...medicine }) => medicine);
  return { medicines, garbled: texts.length > 0 && texts.every(looksGarbled) };
}

export function parsePrescription(text: string): PrescriptionRead {
  return parsePrescriptionPasses([text]);
}
