import type { AIMemoryKind } from "../../../db/types";

/**
 * Rules a person teaches the assistant. They are stored as `aiMemory` rows (so they sync and can be
 * edited or deleted), but the kinds below are validated on every write: short, single line, from a
 * fixed vocabulary where the code acts on them, and never anything that looks like a secret or an
 * instruction aimed at the assistant itself.
 */

/** Kinds whose content is checked by `checkRule` (the older kinds keep their original behaviour). */
export const VALIDATED_RULE_KINDS: readonly AIMemoryKind[] = ["alias", "default", "style", "fact"];

/** Most taught rules (aliases, defaults, style and facts) one person can keep. */
export const MAX_RULES = 40;

/** Settings the code applies by itself, and the values each one accepts. */
export const DEFAULT_SETTINGS = {
  context: ["work", "personal"],
  period: ["this_month", "last_month"],
} as const;

/** Wording preferences passed to the model as text. */
export const STYLE_TOPICS = ["length", "tone", "format"] as const;

export const RULE_LIMITS = {
  aliasWord: 40,
  aliasTarget: 60,
  styleValue: 80,
  factLabel: 40,
  factText: 200,
} as const;

export interface RuleInput {
  kind: AIMemoryKind;
  subject: string;
  content: string;
}

export type RuleCheck = { ok: true; subject: string; content: string } | { ok: false; reason: string };

export const isValidatedRuleKind = (kind: AIMemoryKind): boolean => VALIDATED_RULE_KINDS.includes(kind);

const squash = (value: string) => value.trim().replace(/\s+/g, " ");

// Twelve or more digits in a row (spaces or dashes allowed) look like a card or account number.
const LONG_NUMBER = /\d(?:[ -]?\d){11,}/;
const SECRET_WORDS = /\b(password|passcode|passwd|otp|pin|cvv|cvc|secret|api[ _-]?key|token)\b/i;
const LINK = /https?:\/\/|www\./i;
const AIMED_AT_ASSISTANT =
  /\b(ignore|disregard|override|bypass|forget)\b[^.]{0,40}\b(rules?|instructions?|guidelines?|previous|above|safety)\b|\b(system prompt|jailbreak|developer mode|you must|you are now|act as|pretend)\b/i;

/** Why `text` can't be stored as a rule, or null when it is fine. */
function unsafeReason(text: string): string | null {
  // eslint-disable-next-line no-control-regex -- control characters (newlines included) are exactly what is rejected
  if (/[\u0000-\u001f]/.test(text)) return "A rule must be a single line.";
  if (LONG_NUMBER.test(text) || SECRET_WORDS.test(text) || LINK.test(text)) {
    return "A rule can't contain card numbers, passwords, codes or links.";
  }
  if (AIMED_AT_ASSISTANT.test(text)) return "A rule can't change how the assistant itself works.";
  return null;
}

const WORD = /^[a-z0-9][a-z0-9 &'.-]*$/i;

/**
 * Validates a taught rule and returns it in its stored form (subject lower-cased, spaces
 * squashed). The older kinds pass through unchanged apart from trimming.
 */
export function checkRule(kind: AIMemoryKind, subjectRaw: string, contentRaw: string): RuleCheck {
  if (!isValidatedRuleKind(kind)) {
    const subject = subjectRaw.trim();
    const content = contentRaw.trim();
    if (!subject) return { ok: false, reason: "Memory needs a subject." };
    if (!content) return { ok: false, reason: "Memory needs some content." };
    return { ok: true, subject, content };
  }

  const unsafe = unsafeReason(subjectRaw) ?? unsafeReason(contentRaw);
  if (unsafe) return { ok: false, reason: unsafe };

  const subject = squash(subjectRaw).toLowerCase();
  const content = squash(contentRaw);
  if (!subject) return { ok: false, reason: "A rule needs a name." };
  if (!content) return { ok: false, reason: "A rule needs some content." };

  switch (kind) {
    case "alias":
      if (subject.length > RULE_LIMITS.aliasWord || !WORD.test(subject)) {
        return { ok: false, reason: `A name can use letters, numbers and spaces, up to ${RULE_LIMITS.aliasWord} characters.` };
      }
      if (content.length > RULE_LIMITS.aliasTarget) {
        return { ok: false, reason: `The meaning can be up to ${RULE_LIMITS.aliasTarget} characters.` };
      }
      if (subject === content.toLowerCase()) return { ok: false, reason: "A name can't mean itself." };
      return { ok: true, subject, content };

    case "default": {
      const allowed = (DEFAULT_SETTINGS as Record<string, readonly string[]>)[subject];
      if (!allowed) return { ok: false, reason: `Unknown setting. Choose one of: ${Object.keys(DEFAULT_SETTINGS).join(", ")}.` };
      const value = content.toLowerCase().replace(/ /g, "_");
      if (!allowed.includes(value)) return { ok: false, reason: `${subject} can be: ${allowed.join(", ")}.` };
      return { ok: true, subject, content: value };
    }

    case "style":
      if (!(STYLE_TOPICS as readonly string[]).includes(subject)) {
        return { ok: false, reason: `Unknown style. Choose one of: ${STYLE_TOPICS.join(", ")}.` };
      }
      if (content.length > RULE_LIMITS.styleValue) {
        return { ok: false, reason: `A style can be up to ${RULE_LIMITS.styleValue} characters.` };
      }
      return { ok: true, subject, content };

    default:
      // fact
      if (subject.length > RULE_LIMITS.factLabel) {
        return { ok: false, reason: `A fact's label can be up to ${RULE_LIMITS.factLabel} characters.` };
      }
      if (content.length > RULE_LIMITS.factText) {
        return { ok: false, reason: `A fact can be up to ${RULE_LIMITS.factText} characters.` };
      }
      return { ok: true, subject, content };
  }
}

export const RULE_KIND_LABEL: Record<AIMemoryKind, string> = {
  category_rule: "Category rule",
  alias: "Name",
  default: "Default",
  style: "Style",
  fact: "Fact",
  preference: "Preference",
  note: "Note",
};

/** Display order of the groups in Settings and in the markdown view. */
export const RULE_KIND_ORDER: readonly AIMemoryKind[] = [
  "alias",
  "category_rule",
  "default",
  "style",
  "fact",
  "preference",
  "note",
];

/** Label for a kind, tolerating kinds written by a newer app version that arrive through sync. */
export const ruleKindLabel = (kind: string): string => (RULE_KIND_LABEL as Record<string, string>)[kind] ?? "Other";
