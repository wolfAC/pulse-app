import type { AIMemoryKind } from "../../../db/types";
import { checkRule, isValidatedRuleKind, type RuleInput } from "./rules";

interface SectionDef {
  heading: string;
  kind: AIMemoryKind;
  /** "arrow" lines read `word → meaning`; "colon" lines read `label: value`. */
  style: "arrow" | "colon";
}

const SECTIONS: readonly SectionDef[] = [
  { heading: "Names", kind: "alias", style: "arrow" },
  { heading: "Category rules", kind: "category_rule", style: "arrow" },
  { heading: "Defaults", kind: "default", style: "colon" },
  { heading: "Style", kind: "style", style: "colon" },
  { heading: "Facts", kind: "fact", style: "colon" },
  { heading: "Older preferences", kind: "preference", style: "colon" },
  { heading: "Older notes", kind: "note", style: "colon" },
];

const TITLE = "# Assistant rules";

/** Writes the rules as markdown, grouped by type. Empty groups are left out. */
export function renderRules(rules: readonly RuleInput[]): string {
  const parts = [TITLE];
  for (const section of SECTIONS) {
    const items = rules
      .filter((r) => r.kind === section.kind)
      .sort((a, b) => a.subject.localeCompare(b.subject));
    if (!items.length) continue;
    const lines = items.map((r) =>
      section.style === "arrow" ? `- ${r.subject} → ${r.content}` : `- ${r.subject}: ${r.content}`,
    );
    parts.push(`## ${section.heading}\n${lines.join("\n")}`);
  }
  return `${parts.join("\n\n")}\n`;
}

export interface RuleParseError {
  /** 1-based line number in the text. */
  line: number;
  text: string;
  reason: string;
}

export interface RuleParseResult {
  rules: RuleInput[];
  errors: RuleParseError[];
}

const BULLET = /^[-*]\s+(.*)$/;

/**
 * Reads markdown written by `renderRules` (or by hand). Lines that cannot be understood or fail
 * validation are reported, never saved and never dropped silently.
 */
export function parseRules(text: string): RuleParseResult {
  const rules: RuleInput[] = [];
  const errors: RuleParseError[] = [];
  let section: SectionDef | null = null;
  let known = true;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (!trimmed || /^#\s/.test(trimmed)) return;

    const heading = trimmed.match(/^##\s+(.*)$/);
    if (heading) {
      section = SECTIONS.find((s) => s.heading.toLowerCase() === heading[1].trim().toLowerCase()) ?? null;
      known = section !== null;
      if (!section) errors.push({ line, text: trimmed, reason: "Unknown section." });
      return;
    }

    const bullet = trimmed.match(BULLET);
    if (!bullet) {
      errors.push({ line, text: trimmed, reason: "Each rule must start with “- ”." });
      return;
    }
    if (!section) {
      if (known) errors.push({ line, text: trimmed, reason: "This rule is not under a section." });
      else errors.push({ line, text: trimmed, reason: "Skipped: its section is unknown." });
      return;
    }

    const body = bullet[1];
    const at = section.style === "arrow" ? body.search(/→|->/) : body.indexOf(":");
    if (at < 0) {
      errors.push({
        line,
        text: trimmed,
        reason: section.style === "arrow" ? "Write it as “word → meaning”." : "Write it as “label: value”.",
      });
      return;
    }
    const separatorLength = section.style === "arrow" && body.startsWith("->", at) ? 2 : 1;
    const subject = body.slice(0, at).trim();
    const content = body.slice(at + separatorLength).trim();

    const check = checkRule(section.kind, subject, content);
    if (!check.ok) {
      errors.push({ line, text: trimmed, reason: check.reason });
      return;
    }
    if (!isValidatedRuleKind(section.kind) && (check.subject.length > 100 || check.content.length > 500)) {
      errors.push({ line, text: trimmed, reason: "This rule is too long." });
      return;
    }
    rules.push({ kind: section.kind, subject: check.subject, content: check.content });
  });

  return { rules, errors };
}
