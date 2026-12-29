import { MONTHS, wordsOf } from "./question";

/** Words in names that say nothing about which one is meant. */
const COMMON = new Set(
  ("and the for with from other others payment payments pay paid money transfer transfers bank account shop store india pvt ltd private limited services service " +
    "this last month week year day days total amount spend spent spending expense expenses income received sent bought cost what when which much many most biggest " +
    "largest highest lowest smallest least did have does was were why how compare compared change changed more less than top all any our you your upi card cash today yesterday time times").split(" "),
);

/** What questions about money are made of. Anything else is something the app doesn't know about. */
const KNOWN = new Set(
  ("i me my mine we our it its the a an and or of on in at to for from by with as is are was were be been am do does did done have has had that this these those there here " +
    "how much many often what what's whats which who whom where when tell show list give find see please can you just only so far up down out over off into about going goes go went gone got get gets getting " +
    "spend spends spent spending expense expenses expensive cost costs costing pay pays paid paying payment payments purchase purchases bought buy buying transaction transactions order orders ordered bill money amount " +
    "income earn earned earning earnings salary receive received came come coming credited source sources entry entries net left remaining keep kept after savings saving save saved " +
    "total totals sum altogether overall all every everything each any thing things one single " +
    "average averages averaged avg mean typical typically normal normally usual usually per day days daily week weeks weekly month months monthly year years yearly " +
    "percent percentage share part portion fraction big took take takes " +
    "biggest largest highest most top smallest lowest least cheapest priciest costliest max maximum min minimum more less fewer higher lower than versus vs compare compared comparison difference between change changed changes increase increased decrease decreased rise rises risen drop dropped " +
    "category categories merchant merchants shop shops store stores payee payees place places number count times time use used using size " +
    "if suppose cut reduce halve half double raise would happens happen lets let " +
    "kharcha made will gave give giving add ride rides trip trips app apps person people based reduced reduces happen numbers figures " +
    "today yesterday last past previous prior current now since during until till back then same other rupees rs inr two three four five six seven ten thirty").split(" ").concat(MONTHS, MONTHS.map((m) => m.slice(0, 3)), ["sept"]),
);

/** Other everyday words for a whole category. Only ones as broad as the category: petrol is not all of transport. */
const ALSO: Record<string, string> = { medical: "health", dining: "food", meals: "food" };

const telling = (s: string) => wordsOf(s).filter((w) => w.length > 2 && !COMMON.has(w));
const root = (w: string) => (w.length > 3 ? w.replace(/(ies|s)$/, "") : w);
/** "bill" and "bills", or the start of a longer word: "transport" and "transportation". */
const same = (a: string, b: string) => {
  const [short, long] = a.length < b.length ? [root(a), root(b)] : [root(b), root(a)];
  return short === long || (short.length >= 6 && long.startsWith(short));
};

/** The names (categories or payees) a question means: it shares a telling word with them. */
export function namesIn(words: readonly string[], names: readonly string[]): string[] {
  const asked = words.filter((w) => w.length > 2 && !COMMON.has(w)).flatMap((w) => (ALSO[w] ? [w, ALSO[w]] : [w]));
  return names.filter((name) => telling(name).some((w) => asked.some((a) => same(a, w))));
}

/** The categories and payees a question names. A word that names a category doesn't also name a payee. */
export function mentioned(question: string, categories: readonly string[], payees: readonly string[]) {
  const words = wordsOf(question);
  const inCategories = namesIn(words, categories);
  const rest = words.filter((w) => !inCategories.some((c) => telling(c).some((t) => same(t, w))));
  return { categories: inCategories, payees: namesIn(rest, payees) };
}

/** The words nobody can place: neither part of a question about money nor one of the names. "Spent on spaceships" has one. */
export function unknownWords(question: string, names: readonly string[]): string[] {
  const parts = names.flatMap(wordsOf);
  return question
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length > 1 && !/^\d/.test(w) && !KNOWN.has(w) && !parts.some((p) => same(p, w) || (ALSO[w] && same(p, ALSO[w]))));
}

/** Of several names that fit, the one whose words were all said: "food" means "Food" before "Food & Dining". */
export function closest(question: string, names: readonly string[]): string[] {
  if (names.length < 2) return [...names];
  const said = wordsOf(question);
  const whole = names.filter((n) => telling(n).every((w) => said.some((a) => same(a, w))));
  return whole.length ? whole : [...names];
}
