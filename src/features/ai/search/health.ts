import { type Asked, changeText, dayText, type Found, plural, readQuestion, within } from "./question";

/** A day's value or a workout, slimmed down to what the search needs. Notes and medicines stay out. */
export interface HealthRow {
  date: string;
  /** The metric ("sleep"), or "workout". */
  kind: string;
  value: number;
  unit: string;
  /** Workouts only. */
  workout?: { type: string; name: string; calories: number };
}

const METRICS: { kind: string; label: string; test: RegExp; /** A total over several days makes sense. */ adds: boolean }[] = [
  { kind: "sleep", label: "Sleep", test: /\b(sleep\w*|slept)\b/i, adds: true },
  { kind: "steps", label: "Steps", test: /\b(steps?|walk(?:ed)?)\b/i, adds: true },
  { kind: "water", label: "Water", test: /\b(water|hydrat\w*|dr[aiu]nk)\b/i, adds: true },
  { kind: "calories", label: "Calories", test: /\b(calories?|calorie intake|kcal)\b/i, adds: true },
  { kind: "heart_rate", label: "Heart rate", test: /\b(heart ?rate|pulse|bpm)\b/i, adds: false },
  { kind: "weight", label: "Weight", test: /\b(weigh\w*)\b/i, adds: false },
];
const WORKOUT = /\b(work ?outs?|exercis\w*|train(?:ed|ing)?|gym|r[ua]n(?:ning)?|cycl\w*|sw[iau]m\w*|strength|yoga|hiit)\b/i;
const WORKOUT_TYPES: [string, RegExp][] = [
  ["running", /\br[ua]n(?:ning)?\b/i], ["cycling", /\bcycl\w*\b/i], ["swimming", /\bsw[iau]m\w*\b/i], ["strength", /\bstrength\b/i], ["yoga", /\byoga\b/i], ["hiit", /\bhiit\b/i],
];
const BURNED = /\bburn\w*\b/i;

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-IN");
type Day = { date: string; value: number };

const perDay = (rows: readonly HealthRow[]): Day[] => rows.map(({ date, value }) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
const mean = (days: readonly Day[]) => (days.length ? days.reduce((s, d) => s + d.value, 0) / days.length : 0);

function metric(m: (typeof METRICS)[number], rows: readonly HealthRow[], asked: Asked): Found {
  const mine = rows.filter((r) => r.kind === m.kind);
  const unit = m.kind === "steps" ? "" : ` ${mine[0]?.unit ?? ""}`.trimEnd();
  const now = perDay(within(mine, asked.range));
  const then = asked.before ? perDay(within(mine, asked.before)) : [];
  const show = (n: number) => `${num(n)}${unit}`;
  const range = asked.range.label;
  const sorted = [...now].sort((a, b) => b.value - a.value);

  const lines = [`${m.label} in ${range}: ${now.length ? `${show(mean(now))} a day on average, ${plural(now.length, "day")} logged` : "nothing logged"}`];
  if (sorted.length > 1) lines.push(`Highest: ${show(sorted[0].value)} on ${dayText(sorted[0].date)}`, `Lowest: ${show(sorted[sorted.length - 1].value)} on ${dayText(sorted[sorted.length - 1].date)}`);
  if (asked.before && then.length) {
    lines.push(`${m.label} in ${asked.before.label}: ${show(mean(then))} a day on average, ${plural(then.length, "day")} logged`);
    if (now.length) lines.push(`Change: ${changeText(mean(now), mean(then), show)}`);
  }

  const answer = (): string | null => {
    if (asked.open) return null;
    const last = perDay(mine).at(-1);
    if (!last) return `You haven't logged any ${m.label.toLowerCase()} yet.`;
    if (asked.latest && !asked.named) return `Your latest ${m.label.toLowerCase()} entry: ${show(last.value)} on ${dayText(last.date)}.`;
    if (!now.length) return `No ${m.label.toLowerCase()} logged (${range}). The latest entry is ${show(last.value)} on ${dayText(last.date)}.`;
    if (asked.compare && then.length)
      return `${m.label}, average a day: ${show(mean(now))} (${range}) and ${show(mean(then))} (${asked.before!.label}). That is ${changeText(mean(now), mean(then), show)}.`;
    if (asked.most || asked.least) {
      const day = asked.least ? sorted[sorted.length - 1] : sorted[0];
      return `Your ${asked.least ? "lowest" : "highest"} ${m.label.toLowerCase()} (${range}): ${show(day.value)} on ${dayText(day.date)}.`;
    }
    // Without a period the overall averages have their own quick answer.
    if (!asked.named && m.kind !== "weight" && m.kind !== "heart_rate") return null;
    if (m.kind === "weight" && now.length > 1) return `Your weight (${range}): ${show(now[0].value)} on ${dayText(now[0].date)}, ${show(now[now.length - 1].value)} on ${dayText(now[now.length - 1].date)}.`;
    const all = m.adds && m.kind !== "sleep" && now.length > 1 ? ` ${show(now.reduce((s, d) => s + d.value, 0))} in total.` : "";
    return `${m.label} (${range}): ${show(mean(now))} a day on average, from ${plural(now.length, "logged day")}.${all}`;
  };
  return { answer: answer(), lines };
}

function workouts(question: string, rows: readonly HealthRow[], asked: Asked): Found {
  const type = WORKOUT_TYPES.find(([, test]) => test.test(question))?.[0];
  const mine = rows.filter((r) => r.workout && (!type || r.workout.type === type));
  const now = within(mine, asked.range);
  const then = asked.before ? within(mine, asked.before) : [];
  const range = asked.range.label;
  const word = type ? `${type} workout` : "workout";
  const minutes = (list: readonly HealthRow[]) => list.reduce((s, r) => s + r.value, 0);
  const burned = (list: readonly HealthRow[]) => list.reduce((s, r) => s + (r.workout?.calories ?? 0), 0);
  const summed = (list: readonly HealthRow[]) => `${plural(list.length, word)}, ${num(minutes(list))} minutes, ${num(burned(list))} kcal burned`;
  const one = (r: HealthRow) => `${r.workout!.name || r.workout!.type}, ${num(r.value)} minutes on ${dayText(r.date)}`;
  const longest = [...now].sort((a, b) => b.value - a.value);
  const types = new Map<string, number>();
  for (const r of now) types.set(r.workout!.type, (types.get(r.workout!.type) ?? 0) + 1);

  const lines = [`Workouts in ${range}: ${summed(now)}`];
  if (asked.before && then.length) lines.push(`Workouts in ${asked.before.label}: ${summed(then)}`, `Change: ${changeText(now.length, then.length)}`);
  if (types.size > 1) lines.push(`By type: ${[...types].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", ")}`);
  for (const r of longest.slice(0, 2)) lines.push(`Long workout: ${one(r)}`);

  const answer = (): string | null => {
    if (asked.open || /\b(frequent|common|favou?rite)\b/i.test(question)) return null;
    const last = [...mine].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    if (!last) return `You haven't logged any ${word}s yet.`;
    if (asked.latest && !asked.named) return `Your latest ${word}: ${one(last)}.`;
    if (!now.length) return `No ${word}s logged (${range}). The latest one: ${one(last)}.`;
    if (asked.compare && then.length) return `${plural(now.length, word)} (${range}) and ${then.length} (${asked.before!.label}). In minutes: ${num(minutes(now))} and ${num(minutes(then))}.`;
    if (asked.most && /\blongest\b/i.test(question)) return `Your longest ${word} (${range}): ${one(longest[0])}.`;
    if (!asked.named && !type) return null;
    return `${summed(now)} (${range}).`;
  };
  return { answer: answer(), lines };
}

/** Searches the health logs for what a question is about. Null when it names nothing that is logged there. */
export function searchHealth(question: string, rows: readonly HealthRow[], { today }: { today: Date }): Found | null {
  if (!rows.length) return null;
  const isWorkout = WORKOUT.test(question) || BURNED.test(question);
  const metrics = METRICS.filter((m) => m.test.test(question) && !(isWorkout && m.kind === "calories"));
  const kinds = new Set([...metrics.map((m) => m.kind), ...(isWorkout ? ["workout"] : [])]);
  if (!kinds.size) return null;
  const asked = readQuestion(question, rows.filter((r) => kinds.has(r.kind)).map((r) => r.date), today);
  const found = [...metrics.map((m) => metric(m, rows, asked)), ...(isWorkout ? [workouts(question, rows, asked)] : [])];
  // Two things together ("do I sleep more after a workout") are for the model to put into words.
  return { answer: found.length === 1 ? found[0].answer : null, lines: found.flatMap((f) => f.lines) };
}
