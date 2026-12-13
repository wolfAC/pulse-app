import type { AIMemoryEntry, AIMemoryKind } from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import {
  checkRule,
  isValidatedRuleKind,
  MAX_RULES,
  type RuleInput,
} from "../features/ai/utils/rules";

export const AI_MEMORY_MAX_CONTENT = 500;
export const AI_MEMORY_MAX_SUBJECT = 100;

export interface AIMemoryInput {
  userEmail: string;
  kind: AIMemoryKind;
  subject: string;
  content: string;
  expiresAt?: number;
}

const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

export const makeMemoryKey = (userEmail: string, kind: AIMemoryKind, subject: string) =>
  `${normalise(userEmail)}|${kind}|${normalise(subject)}`;

/**
 * Assistant memory repository: rules, preferences and notes the on-device assistant keeps
 * about the user. Rows are soft-deleted so removals (and "clear memory") sync to other devices.
 */
export const aiMemoryRepo = {
  /** Live entries for a user (not deleted, not expired), newest first. */
  async getAll(userEmail: string): Promise<AIMemoryEntry[]> {
    const now = Date.now();
    const rows = await typedDb.aiMemory
      .where("userEmail")
      .equals(userEmail)
      .filter((e) => !e.deleted && (e.expiresAt === undefined || e.expiresAt > now))
      .toArray();
    return rows.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  /** Creates the entry, or updates (and undeletes) the one with the same user, kind and subject. */
  async upsert(input: AIMemoryInput): Promise<string> {
    let subject = normalise(input.subject).slice(0, AI_MEMORY_MAX_SUBJECT);
    let content = input.content.trim().slice(0, AI_MEMORY_MAX_CONTENT);
    if (!subject) throw new Error("Memory needs a subject.");
    if (!content) throw new Error("Memory needs some content.");

    // Taught rules are validated here so no writer (chat, import, Settings) can store a bad one.
    const taught = isValidatedRuleKind(input.kind);
    if (taught) {
      const check = checkRule(input.kind, input.subject, input.content);
      if (!check.ok) throw new Error(check.reason);
      subject = check.subject;
      content = check.content;
    }

    const memoryKey = makeMemoryKey(input.userEmail, input.kind, subject);
    const now = Date.now();
    const existing = await typedDb.aiMemory.where("memoryKey").equals(memoryKey).first();

    if (taught && (!existing || existing.deleted)) {
      const used = await aiMemoryRepo.countTaughtRules(input.userEmail);
      if (used >= MAX_RULES) {
        throw new Error(`You can keep up to ${MAX_RULES} rules. Delete one to add another.`);
      }
    }

    if (existing) {
      await typedDb.aiMemory.update(existing.id, {
        content,
        expiresAt: input.expiresAt,
        deleted: false,
        deletedAt: undefined,
        updatedAt: now,
        syncVersion: (existing.syncVersion ?? 0) + 1,
      });
      return existing.id;
    }

    const id = generateId();
    await typedDb.aiMemory.add({
      id,
      userEmail: input.userEmail,
      kind: input.kind,
      subject,
      memoryKey,
      content,
      expiresAt: input.expiresAt,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    });
    return id;
  },

  async updateContent(id: string, content: string): Promise<boolean> {
    const record = await typedDb.aiMemory.get(id);
    let trimmed = content.trim().slice(0, AI_MEMORY_MAX_CONTENT);
    if (!record || record.deleted || !trimmed) return false;
    if (isValidatedRuleKind(record.kind)) {
      const check = checkRule(record.kind, record.subject, trimmed);
      if (!check.ok) throw new Error(check.reason);
      trimmed = check.content;
    }
    const updated = await typedDb.aiMemory.update(id, {
      content: trimmed,
      updatedAt: Date.now(),
      syncVersion: (record.syncVersion ?? 0) + 1,
    });
    return updated > 0;
  },

  /** How many taught rules (names, defaults, style, facts) the user has right now. */
  async countTaughtRules(userEmail: string): Promise<number> {
    const now = Date.now();
    return typedDb.aiMemory
      .where("userEmail")
      .equals(userEmail)
      .filter((e) => !e.deleted && isValidatedRuleKind(e.kind) && (e.expiresAt === undefined || e.expiresAt > now))
      .count();
  },

  /** Saves each rule in turn; a rule that fails validation is reported and the rest still save. */
  async importMany(
    userEmail: string,
    rules: readonly RuleInput[],
  ): Promise<{ saved: number; failed: { subject: string; reason: string }[] }> {
    let saved = 0;
    const failed: { subject: string; reason: string }[] = [];
    for (const rule of rules) {
      try {
        await aiMemoryRepo.upsert({ userEmail, ...rule });
        saved++;
      } catch (e) {
        failed.push({ subject: rule.subject, reason: e instanceof Error ? e.message : "Could not save." });
      }
    }
    return { saved, failed };
  },

  async remove(id: string): Promise<void> {
    const record = await typedDb.aiMemory.get(id);
    if (!record || record.deleted) return;
    const now = Date.now();
    await typedDb.aiMemory.update(id, {
      deleted: true,
      deletedAt: now,
      updatedAt: now,
      syncVersion: (record.syncVersion ?? 0) + 1,
    });
  },

  /** Soft-deletes every live entry for the user and returns how many were removed. */
  async clearAll(userEmail: string): Promise<number> {
    const now = Date.now();
    const live = await typedDb.aiMemory
      .where("userEmail")
      .equals(userEmail)
      .filter((e) => !e.deleted)
      .toArray();
    await typedDb.transaction("rw", typedDb.aiMemory, async () => {
      for (const entry of live) {
        await typedDb.aiMemory.update(entry.id, {
          deleted: true,
          deletedAt: now,
          updatedAt: now,
          syncVersion: (entry.syncVersion ?? 0) + 1,
        });
      }
    });
    return live.length;
  },
};
