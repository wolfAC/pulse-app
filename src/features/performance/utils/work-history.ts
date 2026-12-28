import { z } from "zod";

import type { WorkDay, WorkTicket } from "@/db/types";

export const WORK_FILE_FORMAT = "zenso-work-history";
/** Headers of files made under the app's earlier names. */
const OLD_WORK_FILE_FORMATS = ["pulse-work-history", "zenbu-work-history"] as const;
/** A gap longer than this between two commits starts a new working session. */
const SESSION_GAP_MIN = 120;
/** Time credited for the work done before the first commit of a session. */
const SESSION_LEAD_MIN = 30;
const BIG_COMMIT_LINES = 500;

export type ParsedWorkDay = Pick<
  WorkDay,
  "date" | "commits" | "tickets" | "strengths" | "improvements" | "summary"
>;

export interface WorkParseResult {
  days: ParsedWorkDay[];
  /** 1-based line numbers that could not be read. */
  skipped: number[];
}

const count = z.number().finite().nonnegative().catch(0);
const notes = z.array(z.string()).catch([]);

const headerSchema = z.object({
  type: z.literal("header"),
  format: z.enum([WORK_FILE_FORMAT, ...OLD_WORK_FILE_FORMATS]),
  version: z.literal(1),
});

const daySchema = z.object({
  type: z.literal("day"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)),
  commits: z
    .array(
      z.object({
        at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        repo: z.string().optional().catch(undefined),
        msg: z.string().catch("").transform((m) => m.slice(0, 200)),
        add: count,
        del: count,
        ticket: z.string().optional().catch(undefined),
      }),
    )
    .default([]),
  tickets: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().catch("").transform((t) => t.slice(0, 200)),
        done: z.boolean().catch(false),
        reopened: z.boolean().catch(false),
        estimateHours: z.number().nonnegative().optional().catch(undefined),
        loggedHours: z.number().nonnegative().max(24).optional().catch(undefined),
      }),
    )
    .default([]),
  strengths: notes,
  improvements: notes,
  summary: z.string().optional().catch(undefined),
});

const parseJson = (line: string): unknown => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

/**
 * Reads an NDJSON work history file: a header line, then one line per day. A bad line is skipped and
 * reported; a repeated date keeps the last line. Throws when the file is not a work history file.
 */
export function parseWorkHistory(text: string, onProgress?: (percent: number) => void): WorkParseResult {
  // Agents sometimes wrap the file in a Markdown fence.
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const byDate = new Map<string, ParsedWorkDay>();
  const skipped: number[] = [];
  let hasHeader = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("```")) continue;
    const json = parseJson(line);
    if (!hasHeader) {
      if (!headerSchema.safeParse(json).success) break;
      hasHeader = true;
      continue;
    }
    const day = daySchema.safeParse(json);
    if (day.success) {
      const { date, commits, tickets, strengths, improvements, summary } = day.data;
      byDate.set(date, { date, commits, tickets, strengths, improvements, summary });
    } else {
      skipped.push(i + 1);
    }
    if (i % 200 === 0) onProgress?.(Math.round((i / lines.length) * 100));
  }

  if (!hasHeader) throw new Error("This is not a Zenso work history file (.ndjson).");
  if (byDate.size === 0) throw new Error("The file has no readable days.");
  return { days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), skipped };
}

const minutesOf = (at: string) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3, 5));

function hoursFromCommits(times: number[]): number {
  if (times.length === 0) return 0;
  const sorted = [...times].sort((a, b) => a - b);
  let total = 0;
  let start = sorted[0];
  let prev = sorted[0];
  for (const t of sorted.slice(1)) {
    if (t - prev > SESSION_GAP_MIN) {
      total += prev - start + SESSION_LEAD_MIN;
      start = t;
    }
    prev = t;
  }
  total += prev - start + SESSION_LEAD_MIN;
  return Math.min(24, total / 60);
}

const isFinished = (t: WorkTicket) => t.done && !t.reopened;
const isLate = (at: string) => minutesOf(at) >= 22 * 60 || minutesOf(at) < 5 * 60;

export interface DayStats {
  hours: number;
  /** True when the hours were worked out from commit times, not logged time. */
  estimated: boolean;
  overtime: number;
  /** 0–1, or null when there is no ticket information. */
  efficiency: number | null;
}

export function dayStats(day: WorkDay): DayStats {
  const logged = day.tickets.reduce((sum, t) => sum + (t.loggedHours ?? 0), 0);
  const estimated = logged === 0;
  const hours = estimated ? hoursFromCommits(day.commits.map((c) => minutesOf(c.at))) : Math.min(24, logged);
  const overtime = day.scheduledHours === 0 ? hours : Math.max(0, hours - day.scheduledHours);

  let efficiency: number | null = null;
  if (day.tickets.length > 0) {
    if (!estimated) {
      const good = day.tickets.filter(isFinished).reduce((sum, t) => sum + (t.loggedHours ?? 0), 0);
      efficiency = good / logged;
    } else if (day.commits.length > 0) {
      const good = new Set(day.tickets.filter(isFinished).map((t) => t.id));
      efficiency = day.commits.filter((c) => c.ticket && good.has(c.ticket)).length / day.commits.length;
    }
  }
  return { hours, estimated, overtime, efficiency };
}

export interface WorkSummary {
  daysWorked: number;
  daysOffWorked: number;
  hours: number;
  overtime: number;
  efficiency: number | null;
  estimatedDays: number;
  ticketsDone: number;
  strengths: string[];
  improvements: string[];
}

/** The most repeated notes first. */
function topNotes(all: string[], limit = 5): string[] {
  const seen = new Map<string, { text: string; n: number }>();
  for (const raw of all) {
    const text = raw.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    seen.set(key, { text, n: (seen.get(key)?.n ?? 0) + 1 });
  }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, limit).map((v) => v.text);
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function summarizeWork(days: WorkDay[]): WorkSummary {
  const stats = days.map((day) => ({ day, ...dayStats(day) }));
  const worked = stats.filter((s) => s.hours > 0);
  const rated = worked.filter((s) => s.efficiency !== null);
  const ratedHours = rated.reduce((sum, s) => sum + s.hours, 0);
  const efficiency = ratedHours ? rated.reduce((sum, s) => sum + s.efficiency! * s.hours, 0) / ratedHours : null;

  const tickets = days.flatMap((d) => d.tickets);
  const done = new Set(tickets.filter((t) => t.done).map((t) => t.id)).size;
  const reopened = new Set(tickets.filter((t) => t.reopened).map((t) => t.id)).size;
  const lateDays = days.filter((d) => d.commits.some((c) => isLate(c.at))).length;
  const bigCommits = days.flatMap((d) => d.commits).filter((c) => c.add + c.del > BIG_COMMIT_LINES).length;
  const daysOffWorked = worked.filter((s) => s.day.scheduledHours === 0).length;

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (tickets.length > 0 && reopened === 0) strengths.push("No ticket was reopened");
  if (efficiency !== null && efficiency >= 0.75) strengths.push("Most of your time goes to work that gets finished");
  if (worked.length > 0 && lateDays === 0) strengths.push("No late-night commits");
  if (lateDays > 0) improvements.push(`${plural(lateDays, "day")} with commits after 10 pm or before 5 am`);
  if (reopened > 0) improvements.push(`${plural(reopened, "ticket")} reopened: test before marking done`);
  if (bigCommits > 0) improvements.push(`${plural(bigCommits, "commit")} over ${BIG_COMMIT_LINES} lines: split them`);
  if (daysOffWorked > 0) improvements.push(`${plural(daysOffWorked, "day")} off spent working`);
  if (efficiency !== null && efficiency < 0.5) improvements.push("Under half of your time reaches a finished ticket");

  return {
    daysWorked: worked.length,
    daysOffWorked,
    hours: stats.reduce((sum, s) => sum + s.hours, 0),
    overtime: stats.reduce((sum, s) => sum + s.overtime, 0),
    efficiency,
    estimatedDays: worked.filter((s) => s.estimated).length,
    ticketsDone: done,
    strengths: [...strengths, ...topNotes(days.flatMap((d) => d.strengths))],
    improvements: [...improvements, ...topNotes(days.flatMap((d) => d.improvements))],
  };
}
