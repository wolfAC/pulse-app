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
const SLOTS = /(?<![\d/])([0-3]|½|1\/2)\s*[-–—]\s*([0-3]|½|1\/2)\s*[-–—]\s*([0-3]|½|1\/2)(?:\s*[-–—]\s*([0-3]|½|1\/2))?(?![\d/])/;
const NUMBERING = /^\s*(?:\d{1,2}\s*[.)]|[-•*])\s+/;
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
  for (const word of words) {
    const clean = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    if (!clean) continue;
    if (kept.length > 0 && NAME_STOP.test(clean)) break;
    if (kept.length === 0 && /^\d/.test(clean)) return null;
    kept.push(clean);
    if (kept.length === 4) break;
  }
  const name = kept.join(" ").replace(/\.+$/, "");
  return /[A-Za-z]{3,}/.test(name) ? titleCase(name) : null;
}

function readSchedule(entry: string): { frequency: MedicineFrequency; notes: string[] } {
  const slots = SLOTS.exec(entry);
  if (slots) {
    const amounts = slots.slice(1, 5).filter((s): s is string => s !== undefined);
    const taken = amounts.filter((s) => s !== "0").length;
    const notes: string[] = [];
    if (taken >= 3) notes.push(`${taken} times a day`);
    const half = amounts.some((s) => WORD_NUMBERS[s]);
    if (half) notes.push("Half a tablet at a time");
    return { frequency: taken === 2 ? "twice_daily" : "daily", notes };
  }
  for (const [pattern, result] of SCHEDULE_WORDS) {
    if (pattern.test(entry)) return { frequency: result.frequency, notes: result.note ? [result.note] : [] };
  }
  return { frequency: "daily", notes: [] };
}

function readNotes(entry: string, scheduleNotes: string[], compound: string | null): string | undefined {
  const notes = [...scheduleNotes];
  if (compound) notes.push(compound);
  for (const [pattern, text] of TIMING) {
    // "HS" and "bedtime" already mean the daily dose; the note is still useful.
    if (pattern.test(entry) && !notes.includes(text)) notes.push(text);
  }
  const duration = DURATION.exec(entry);
  if (duration) {
    const n = Number(duration[1]);
    const unit = duration[2].toLowerCase();
    const word = unit.startsWith("d") ? "day" : unit.startsWith("w") ? "week" : "month";
    notes.push(`For ${n} ${word}${n === 1 ? "" : "s"}`);
  }
  const text = notes.join(" · ").slice(0, 100);
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : undefined;
}

/** Splits the text into one block per medicine: a numbered or "Tab ..." line plus the lines that continue it. */
function toEntries(text: string): string[] {
  const entries: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    const starts = NUMBERING.test(line) || FORM_START.test(line);
    const hasDoseAndName = DOSE.test(line) && /[A-Za-z]{4,}/.test(line.replace(DOSE, ""));
    if (NOT_A_MEDICINE.test(line) && !FORM_START.test(line)) {
      continue;
    }
    if (starts || (hasDoseAndName && (SLOTS.test(line) || SCHEDULE_WORDS.some(([p]) => p.test(line))))) {
      entries.push(line);
    } else if (entries.length > 0 && entries[entries.length - 1].length < 400) {
      // A continuation: "1-0-1 after food x 30 days" under the medicine's name line.
      const looksLikeDirections = SLOTS.test(line) || SCHEDULE_WORDS.some(([p]) => p.test(line)) || TIMING.some(([p]) => p.test(line)) || DURATION.test(line);
      if (looksLikeDirections && line.length < 80) entries[entries.length - 1] += ` ${line}`;
    }
  }
  return entries;
}

/** True when the text is mostly pieces that are not words, as with handwriting or a blurred photo. */
export function looksGarbled(text: string): boolean {
  const tokens = text.split(/\s+/).map((t) => t.replace(/[^A-Za-z]/g, "")).filter((t) => t.length >= 3);
  if (tokens.length < 6) return tokens.length < 3;
  const broken = tokens.filter((t) => !/[aeiouy]/i.test(t) || /(.)\1\1/.test(t)).length;
  return broken / tokens.length > 0.4;
}

export function parsePrescription(text: string): PrescriptionRead {
  const medicines: PrescribedMedicine[] = [];
  const seen = new Set<string>();
  for (const entry of toEntries(text)) {
    const name = readName(entry);
    if (!name) continue;
    const compound = COMPOUND_DOSE.exec(entry);
    const dose = compound ?? DOSE.exec(entry);
    const schedule = readSchedule(entry.replace(DOSE, " ").replace(COMPOUND_DOSE, " "));
    const medicine: PrescribedMedicine = {
      name,
      dose: dose ? dose[1].replace(",", ".") : undefined,
      unit: dose ? (compound ? compound[3] : dose[2]).toLowerCase().replace("µg", "mcg").replace("ug", "mcg") : undefined,
      frequency: schedule.frequency,
      notes: readNotes(entry, schedule.notes, compound ? `${compound[1]}/${compound[2]} ${compound[3].toLowerCase()}` : null),
    };
    const key = `${medicine.name.toLowerCase()}|${medicine.dose ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    medicines.push(medicine);
    if (medicines.length === 12) break;
  }
  return { medicines, garbled: looksGarbled(text) };
}
