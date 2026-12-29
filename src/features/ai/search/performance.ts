import { changeText, dayText, type Found, plural, readQuestion, within, wordsOf } from "./question";

/** A review, slimmed down to what the search needs. */
export interface ReviewRow {
  date: string;
  score: number;
  metrics: Record<string, number>;
  highlights: string[];
  blockers: string[];
  improvements: string[];
  notes?: string;
}

const METRICS = ["productivity", "quality", "communication", "learning", "wellbeing", "creativity", "relationships", "fitness"];
const LISTS = [
  { key: "blockers", label: "Blockers", test: /\b(block\w*|problems?|obstacles?|stuck|in my way|held me back)\b/i },
  { key: "highlights", label: "Highlights", test: /\b(highlights?|wins?|went well|achiev\w*|proud)\b/i },
  { key: "improvements", label: "To improve", test: /\b(improv\w*|do better)\b/i },
] as const;
const SCORE = /\b(scores?|scored|performance|performing|reviews?|ratings?|rated)\b/i;
/** "What did I write about the deadline". */
const MENTIONS = /\b(?:about|mention\w*|wr[io]te|written|say|said)\b/i;
const FILLER = new Set("what when where which that this with about have from they them there were will would your mine write wrote written mention mentioned said reviews review notes note last week month year score performance were does show list find".split(" "));

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-IN");
const short = (s: string) => (s.length > 90 ? `${s.slice(0, 88).trimEnd()}…` : s);
const mean = (v: readonly number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0);

/** Searches the reviews for what a question is about. Null when it isn't something they can tell. */
export function searchPerformance(question: string, rows: readonly ReviewRow[], { today }: { today: Date }): Found | null {
  if (!rows.length) return null;
  const lists = LISTS.filter((l) => l.test.test(question));
  const metrics = METRICS.filter((m) => new RegExp(`\\b${m === "productivity" ? "productiv\\w*" : m}\\b`, "i").test(question));
  const asked = readQuestion(question, rows.map((r) => r.date), today);

  if (MENTIONS.test(question) && !metrics.length) {
    const wanted = wordsOf(question).filter((w) => w.length > 3 && !FILLER.has(w));
    const hits = (asked.named ? within(rows, asked.range) : [...rows])
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((r) => [...r.highlights, ...r.blockers, ...r.improvements, r.notes ?? ""].filter((t) => wanted.some((w) => wordsOf(t).includes(w))).map((t) => `${dayText(r.date)}: ${short(t)}`))
      .slice(0, 5);
    if (hits.length) return { answer: asked.open ? null : `In your reviews:\n${hits.join("\n")}`, lines: hits };
  }
  if (!lists.length && !metrics.length && !SCORE.test(question) && !asked.open && !asked.compare) return null;

  const now = within(rows, asked.range).sort((a, b) => b.date.localeCompare(a.date));
  const then = asked.before ? within(rows, asked.before) : [];
  const range = asked.range.label;
  const key = metrics[0];
  const label = key ? `${key[0].toUpperCase()}${key.slice(1)}` : "Score";
  const values = (list: readonly ReviewRow[]) => list.flatMap((r) => { const v = key ? r.metrics[key] : r.score; return typeof v === "number" ? [{ date: r.date, v }] : []; });
  const a = values(now);
  const b = values(then);
  const nowMean = mean(a.map((x) => x.v));
  const thenMean = mean(b.map((x) => x.v));
  const sorted = [...a].sort((x, y) => y.v - x.v);

  const lines = [`${label} in ${range}: ${a.length ? `${num(nowMean)} on average, ${plural(a.length, "review")}` : "no reviews"}`];
  if (asked.before && b.length) {
    lines.push(`${label} in ${asked.before.label}: ${num(thenMean)} on average, ${plural(b.length, "review")}`);
    if (a.length) lines.push(`Change: ${changeText(nowMean, thenMean)}`);
    if (!key && a.length) {
      const moved = METRICS.map((m) => {
        const of = (list: readonly ReviewRow[]) => list.flatMap((r) => (typeof r.metrics[m] === "number" ? [r.metrics[m]] : []));
        return { m, n: of(now), t: of(then) };
      }).filter((x) => x.n.length && x.t.length && num(mean(x.n)) !== num(mean(x.t)));
      moved.sort((x, y) => Math.abs(mean(y.n) - mean(y.t)) - Math.abs(mean(x.n) - mean(x.t)));
      for (const x of moved.slice(0, 3)) lines.push(`${x.m[0].toUpperCase()}${x.m.slice(1)}: ${num(mean(x.n))}, before ${num(mean(x.t))}`);
    }
  }
  const items = (l: (typeof LISTS)[number], list: readonly ReviewRow[]) => list.flatMap((r) => r[l.key].filter(Boolean).map((t) => `${dayText(r.date)}: ${short(t)}`));
  for (const l of lists.length ? lists : LISTS.slice(0, 2)) for (const item of items(l, now).slice(0, 3)) lines.push(`${l.label}, ${item}`);

  const answer = (): string | null => {
    if (asked.open) return null;
    if (lists.length === 1) {
      // Without a period, the latest review has its own quick answer.
      if (!asked.named) return null;
      const list = items(lists[0], now);
      return list.length ? `${lists[0].label} (${range}):\n${list.slice(0, 8).join("\n")}` : `No ${lists[0].label.toLowerCase()} in your reviews (${range}).`;
    }
    if (lists.length || metrics.length > 1) return null;
    if (/\bmetrics?\b/i.test(question)) return null;
    if (asked.compare && a.length && b.length) return `${label}, on average: ${num(nowMean)} (${range}) and ${num(thenMean)} (${asked.before!.label}). That is ${changeText(nowMean, thenMean)}.`;
    if ((asked.most || asked.least) && sorted.length) {
      const x = asked.least ? sorted[sorted.length - 1] : sorted[0];
      return `Your ${asked.least ? "lowest" : "highest"} ${label.toLowerCase()} (${range}): ${num(x.v)} on ${dayText(x.date)}.`;
    }
    if (asked.count && /\breviews?\b/i.test(question)) return `${plural(now.length, "review")} (${range}).`;
    if (!asked.named && !key) return null;
    if (!a.length) return `No ${key ? `${key} score` : "reviews"} (${range}).`;
    return `${label} (${range}): ${num(nowMean)}${a.length > 1 ? ` on average, from ${plural(a.length, "review")}` : `, on ${dayText(a[0].date)}`}.`;
  };
  const text = answer();
  return text || a.length || b.length || lines.length > 1 ? { answer: text, lines } : null;
}
