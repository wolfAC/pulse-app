"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { generateId } from "@/lib/utils";

import { interpretQuestion } from "../calc/interpret";
import { runCalc } from "../calc/execute";
import type { CalcRow } from "../calc/spec";

import { answer as sessionAnswer, correct as sessionCorrect, startSession, type Session, type Turn } from "../creation/session";
import { readWithModel, suggestSteps } from "../creation/interpret";
import { actionByName, detectAction } from "../creation/registry";
import type { ActionSpec, Args, ParseContext } from "../creation/types";
import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain, LLMMessage } from "../types";
import type { AnalyticsInput, DomainContext } from "../utils/ai-context";
import { billToDraft, findDuplicate, type AmountCandidate, type DateCandidate } from "../utils/bill-parser";
import { HINT_MESSAGES, judgeFrame, type FrameMetrics } from "../utils/frame-quality";
import { isAbort, OCR_PASS_SEPARATOR, readBillText, type BillReader } from "../utils/ocr";
import { parsePrescriptionPasses } from "../utils/prescription-parser";
import { buildFactsFallback, buildRetryNote, planAnswer } from "../utils/answer-planner";
import type { SearchRecords } from "../search";
import { verifyNumbers } from "../utils/number-verifier";
import { buildMessages } from "../utils/prompts";
import {
  buildRuleProposalMessages,
  checkProposal,
  describeRule,
  parseRuleProposalReply,
  proposeRuleFromText,
  type RuleProposal,
  TEACHING_HINT,
} from "../utils/rule-learning";
import { buildRulesBlock, EMPTY_RULES, type RuleSet } from "../utils/rules-apply";
import {
  buildCategoryMessages,
  categoryOptions,
  describeDraft,
  parseCategoryReply,
  parseTransactionDraft,
  type TransactionDraft,
  validateDraft,
} from "../utils/transaction-draft";
import type { UseLLMResult } from "./use-llm";

/** Where an answer came from; the UI shows this under each reply. */
export type AnswerSource =
  | "model"
  | "shortcut"
  | "help"
  | "guardrail"
  | "no_data"
  | "no_model"
  | "fallback"
  | "unavailable"
  | "draft"
  | "rule"
  /** A guided creation (goal, ...): questions and the plan card. */
  | "create"
  /** Worked out by code from the user's transactions; see `ChatMessage.calc`. */
  | "calc"
  /** A bill photo read on this device; see `ChatMessage.draft.scan`. */
  | "scan";

export type DraftStatus = "open" | "saving" | "saved" | "cancelled";
export type RuleStatus = "open" | "saving" | "saved" | "dismissed";
export type PlanStatus = "open" | "saving" | "saved" | "cancelled";

/** A plan for something to create, waiting for the user to confirm; nothing is saved until they do. */
export interface PlanDraft {
  action: string;
  args: Args;
  /** Steps of the plan (milestones for a goal). */
  items: string[];
  status: PlanStatus;
  error?: string;
  /** True when the on-device model read the message or suggested the steps. */
  modelUsed: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: AnswerSource;
  /** True while the model is still writing this reply. */
  streaming?: boolean;
  stopped?: boolean;
  /** How long the model took to answer, in milliseconds. */
  elapsedMs?: number;
  /** When it was sent, or when the answer was finished. Missing on messages of earlier versions. */
  at?: number;
  /** `performance.now()` when the model started on this reply; drives the live timer. */
  startedAt?: number;
  /** A transaction waiting for the user to confirm; nothing is saved until they do. */
  draft?: { value: TransactionDraft; status: DraftStatus; error?: string; scan?: ScanInfo };
  /** True while a bill photo is being read; the thread offers Stop. */
  scanning?: boolean;
  /** A rule the user taught in chat, waiting for them to save it; nothing is stored until they do. */
  rule?: { value: RuleProposal; status: RuleStatus; error?: string };
  /** Something to create, as a plan the user can edit and confirm. */
  plan?: PlanDraft;
  /** How a calculated answer was reached, so a wrong reading of the question is visible. */
  calc?: { caption: string; steps: string[]; modelUsed: boolean; /** Read in code, from the transactions. */ fromData?: boolean };
  /** The figures the search gave the model, to check its answer against. */
  found?: string[];
}

/** What was read from a bill, kept next to its draft so the card can offer the other candidates. */
export interface ScanInfo {
  amounts: AmountCandidate[];
  dates: DateCandidate[];
  /** "low" asks the person to check the total. */
  confidence: "high" | "medium" | "low";
  /** A saved transaction that looks like this bill. */
  duplicate?: string;
  /** Why the photo may have been hard to read (too dark, blurry, glare), when the capture measured it. */
  poorRead?: string;
}

/** What the calculation engine needs. Leave out to answer everything the way it was before. */
export interface CalcOptions {
  /** The user's recent transactions, slimmed down for calculating. */
  rows: readonly CalcRow[];
  /** The user's category names, given to the model so it does not invent others. */
  categories: readonly string[];
  /** Let the model read questions into calculations. Off, only plain arithmetic is answered here. */
  useModel: boolean;
}

interface Pending {
  domain: AIDomain;
  question: string;
  facts: DomainContext;
  /** Earlier turns, captured before the question was added to the thread. */
  history: LLMMessage[];
  /** Try it as a calculation first once the model is ready. */
  calc?: boolean;
}

interface Options {
  llm: UseLLMResult;
  /** True once the person has chosen a model in Settings. Without one, open questions cannot be answered. */
  modelSelected: boolean;
  analytics: AnalyticsInput | null | undefined;
  /** Counts everything again. Asked before saying "no numbers yet": the saved summary can be missing or old. */
  recount?: () => Promise<AnalyticsInput | null>;
  currency?: string;
  /** Saved category rules (merchant to category) from assistant memory. */
  categoryRules?: Record<string, string>;
  /** Active work/personal context for the category list. */
  context?: "work" | "personal";
  /** What the user has taught the assistant (names, defaults, wording, facts). */
  rules?: RuleSet;
  calc?: CalcOptions;
  /** The stored records, searched before the model is asked. */
  records?: SearchRecords;
  /** Reads the text on a bill photo. Defaults to the on-device reader; a parameter so tests can stand in. */
  readBill?: BillReader;
  /** Persists a confirmed draft. The screen owns the write and the toasts; throw to report failure. */
  onSaveDraft?: (draft: TransactionDraft, meta: { categoryChanged: boolean }) => Promise<void>;
  /** Creates what a confirmed plan describes (a goal, ...). The screen owns the write and the toasts; throw to report failure. */
  onSavePlan?: (action: string, args: Args, items: string[]) => Promise<void>;
  /** Stores a rule the user confirmed. The screen owns the write and the toasts; throw to report failure. */
  onSaveRule?: (rule: RuleProposal) => Promise<void>;
  /** The saved value of a rule with this kind and name, so the card can say what it replaces. */
  findRule?: (kind: RuleProposal["kind"], subject: string) => string | undefined;
}

const emptyThreads = (): Record<AIDomain, ChatMessage[]> => ({ finance: [], health: [], performance: [] });

/**
 * Chat orchestration. Each question is planned first (refuse, answer from data, or use the
 * model). Model answers stream, are checked against the data, retried once if a number cannot
 * be verified, and replaced by the plain figures if the retry fails too.
 * Threads are kept by the session (../session), one per domain.
 */
export function useAssistantChat({ llm, modelSelected, analytics, recount, currency, categoryRules, context = "personal", rules = EMPTY_RULES, calc, records, readBill = readBillText, onSaveDraft, onSaveRule, onSavePlan, findRule }: Options) {
  const [threads, setThreads] = useState<Record<AIDomain, ChatMessage[]>>(emptyThreads);
  const [pending, setPending] = useState<Pending | null>(null);
  const busyRef = useRef(false);
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const llmRef = useRef(llm);
  llmRef.current = llm;

  const append = useCallback((domain: AIDomain, message: ChatMessage) => {
    setThreads((prev) => ({ ...prev, [domain]: [...prev[domain], { at: Date.now(), ...message }] }));
  }, []);

  const patch = useCallback((domain: AIDomain, id: string, patched: Partial<ChatMessage>) => {
    const change = patched.streaming === false ? { at: Date.now(), ...patched } : patched;
    setThreads((prev) => ({
      ...prev,
      [domain]: prev[domain].map((m) => (m.id === id ? { ...m, ...change } : m)),
    }));
  }, []);

  const runModel = useCallback(
    async (domain: AIDomain, question: string, facts: DomainContext, history: LLMMessage[]) => {
      busyRef.current = true;
      const replyId = generateId();
      const startedAt = performance.now();
      const took = () => Math.round(performance.now() - startedAt);
      append(domain, { id: replyId, role: "assistant", content: "", source: "model", streaming: true, startedAt });

      try {
        const generate = async (extraNote?: string) => {
          const messages = buildMessages(domain, question, facts.text, history, undefined, facts.crossDomain, buildRulesBlock(rules));
          if (extraNote) messages.splice(messages.length - 1, 0, { role: "system", content: extraNote });
          let text = "";
          patch(domain, replyId, { content: "" });
          await llmRef.current.chat(messages, (delta) => {
            text += delta;
            patch(domain, replyId, { content: text });
          });
          return text;
        };

        let text = await generate();
        if (llmRef.current.wasAborted()) {
          patch(domain, replyId, { streaming: false, stopped: true });
          return;
        }
        if (!text.trim()) {
          patch(domain, replyId, { content: "Sorry, I couldn't come up with an answer.", source: "fallback", streaming: false, elapsedMs: took() });
          return;
        }

        let check = verifyNumbers(text, facts.text, question);
        if (!check.ok) {
          text = await generate(buildRetryNote(check.unsupported));
          if (llmRef.current.wasAborted()) {
            patch(domain, replyId, { streaming: false, stopped: true });
            return;
          }
          check = verifyNumbers(text, facts.text, question);
          if (!check.ok || !text.trim()) {
            patch(domain, replyId, { content: buildFactsFallback(domain, facts), source: "fallback", streaming: false, elapsedMs: took() });
            return;
          }
        }
        patch(domain, replyId, { streaming: false, elapsedMs: took(), found: facts.found });
      } finally {
        busyRef.current = false;
      }
    },
    [append, patch, rules],
  );

  const remove = useCallback((domain: AIDomain, id: string) => {
    setThreads((prev) => ({ ...prev, [domain]: prev[domain].filter((m) => m.id !== id) }));
  }, []);

  /**
   * Asks the model what to calculate, runs it in code and writes the answer from a template.
   * Returns false when it could not (bad spec, unknown name, no rows), so the caller can use the old path.
   */
  const runCalcFlow = useCallback(
    async (domain: AIDomain, question: string, options: CalcOptions): Promise<boolean> => {
      busyRef.current = true;
      const replyId = generateId();
      const startedAt = performance.now();
      append(domain, { id: replyId, role: "assistant", content: "", source: "calc", streaming: true, startedAt });
      try {
        const today = new Date();
        const read = await interpretQuestion(
          (messages, chatOptions) => llmRef.current.chat(messages, () => {}, chatOptions),
          question,
          { today, categories: options.categories },
        );
        if (llmRef.current.wasAborted()) {
          patch(domain, replyId, { streaming: false, stopped: true });
          return true;
        }
        const result = read.ok ? runCalc(read.spec, options.rows, { today, currency }) : null;
        if (!result?.ok) {
          remove(domain, replyId);
          return false;
        }
        patch(domain, replyId, {
          content: result.text,
          streaming: false,
          elapsedMs: Math.round(performance.now() - startedAt),
          calc: { caption: result.caption, steps: result.steps, modelUsed: true },
        });
        return true;
      } finally {
        busyRef.current = false;
      }
    },
    [append, currency, patch, remove],
  );

  const historyFor = (domain: AIDomain): LLMMessage[] =>
    threadsRef.current[domain]
      .filter((m) => !m.streaming && m.content.trim().length > 0)
      .map((m): LLMMessage => ({ role: m.role, content: m.content }));

  const patchDraft = useCallback(
    (domain: AIDomain, id: string, change: Partial<NonNullable<ChatMessage["draft"]>>) => {
      setThreads((prev) => ({
        ...prev,
        [domain]: prev[domain].map((m) => (m.id === id && m.draft ? { ...m, draft: { ...m.draft, ...change } } : m)),
      }));
    },
    [],
  );

  /** Turns "add expense 450 lunch" into a draft card. The model, if loaded, only suggests a category. */
  const draftTransaction = useCallback(
    async (domain: AIDomain, question: string) => {
      const parsed = parseTransactionDraft(question, { rules: categoryRules, context, aliases: rules.aliases });
      if (!parsed.ok) {
        append(domain, { id: generateId(), role: "assistant", content: parsed.reply, source: "draft" });
        return;
      }
      const draft = parsed.draft;
      if (!draft.category && llmRef.current.status === "ready") {
        busyRef.current = true;
        try {
          const options = categoryOptions(draft.type, draft.context);
          const reply = await llmRef.current.chat(buildCategoryMessages(question, draft.type, options), () => {}, {
            temperature: 0,
            maxTokens: 16,
          });
          const picked = parseCategoryReply(reply, options);
          if (picked && !llmRef.current.wasAborted()) {
            draft.category = picked;
            draft.categorySource = "model";
          }
        } finally {
          busyRef.current = false;
        }
      }
      append(domain, {
        id: generateId(),
        role: "assistant",
        content: draft.category
          ? "Here's what I understood. Check it, then confirm to save."
          : "I couldn't tell the category. Pick one, then confirm to save.",
        source: "draft",
        draft: { value: draft, status: "open" },
      });
    },
    [append, categoryRules, context, rules.aliases],
  );

  const scanAbortRef = useRef<AbortController | null>(null);
  const [scanning, setScanning] = useState(false);

  /** Stops reading the bill photo that is in progress. */
  const stopScan = useCallback(() => scanAbortRef.current?.abort(), []);

  /**
   * Reads a bill photo into a draft card. Nothing is saved until the person confirms, the photo is
   * not kept, and the numbers come from the text on the bill, never from a model.
   */
  const scanBill = useCallback(
    async (domain: AIDomain, image: Blob, metrics: FrameMetrics | null) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setScanning(true);
      const controller = new AbortController();
      scanAbortRef.current = controller;
      const replyId = generateId();
      const startedAt = performance.now();
      append(domain, { id: generateId(), role: "user", content: "Scanned a bill" });
      append(domain, { id: replyId, role: "assistant", content: "Reading the bill…", source: "scan", streaming: true, scanning: true, startedAt });
      const finish = (change: Partial<ChatMessage>) =>
        patch(domain, replyId, { streaming: false, scanning: false, elapsedMs: Math.round(performance.now() - startedAt), ...change });
      try {
        const text = await readBill(
          image,
          (fraction) => patch(domain, replyId, { content: `Reading the bill… ${Math.round(fraction * 100)}%` }),
          controller.signal,
        );
        const poorRead = (() => {
          if (!metrics) return undefined;
          const verdict = judgeFrame(metrics);
          return verdict.hint === "ok" ? undefined : HINT_MESSAGES[verdict.hint];
        })();
        const { bill, draft } = billToDraft(text, { rules: categoryRules, context, aliases: rules.aliases });
        if (!draft) {
          finish({
            content: `I couldn't find a total on that bill.${poorRead ? ` The photo looked off: ${poorRead.toLowerCase()}` : ""} Try again with the whole bill in the frame, flat and in good light, or add it by typing it here.`,
          });
          return;
        }
        const duplicate = findDuplicate(draft, calc?.rows ?? []);
        finish({
          content:
            bill.confidence === "low"
              ? "I read this bill but I'm not sure about the total. Please check it, then confirm to save."
              : "I read this bill. Check it, then confirm to save.",
          source: "scan",
          draft: {
            value: draft,
            status: "open",
            scan: {
              amounts: bill.amounts.slice(0, 4),
              dates: bill.dates.slice(0, 3),
              confidence: bill.confidence,
              duplicate: duplicate ? `${duplicate.merchant ?? duplicate.category} on ${duplicate.date}` : undefined,
              poorRead,
            },
          },
        });
      } catch (e) {
        finish(
          isAbort(e)
            ? { content: "Stopped reading the bill." }
            : { content: "I couldn't read that photo on this device. Try again, or add the transaction by typing it here." },
        );
      } finally {
        scanAbortRef.current = null;
        busyRef.current = false;
        setScanning(false);
      }
    },
    [append, calc, categoryRules, context, patch, readBill, rules.aliases],
  );

  /**
   * A photo of a PRINTED prescription: read on this device, then one editable "add medicine" card per
   * medicine found. Nothing is saved until the person confirms each card. Handwriting is not read.
   */
  const scanPrescription = useCallback(
    async (domain: AIDomain, image: Blob, metrics: FrameMetrics | null) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setScanning(true);
      const controller = new AbortController();
      scanAbortRef.current = controller;
      const replyId = generateId();
      const startedAt = performance.now();
      append(domain, { id: generateId(), role: "user", content: "Scanned a prescription" });
      append(domain, { id: replyId, role: "assistant", content: "Reading the prescription…", source: "scan", streaming: true, scanning: true, startedAt });
      const finish = (change: Partial<ChatMessage>) =>
        patch(domain, replyId, { streaming: false, scanning: false, elapsedMs: Math.round(performance.now() - startedAt), ...change });
      try {
        const text = await readBill(
          image,
          (fraction) => patch(domain, replyId, { content: `Reading the prescription… ${Math.round(fraction * 100)}%` }),
          controller.signal,
          { passes: 2 },
        );
        const read = parsePrescriptionPasses(text.split(OCR_PASS_SEPARATOR));
        if (read.medicines.length === 0) {
          const verdict = metrics ? judgeFrame(metrics) : null;
          const poorRead = verdict && verdict.hint !== "ok" ? ` The photo looked off: ${HINT_MESSAGES[verdict.hint].toLowerCase()}` : "";
          finish({
            content: `I couldn't find any medicines on that photo. I can only read printed prescriptions, not handwriting${read.garbled ? ", and this one looks handwritten or too blurry" : ""}.${poorRead} Try again with the whole printed page in the frame, flat and in good light, or add a medicine by typing it here.`,
          });
          return;
        }
        const count = read.medicines.length;
        finish({
          content: `I found ${count} ${count === 1 ? "medicine" : "medicines"} on this prescription. Names and doses can be misread, so check each card against the paper, then save the ones you want.`,
          source: "scan",
        });
        for (const m of read.medicines) {
          const args: Args = { name: m.name, frequency: m.frequency };
          if (m.dose) args.dose = m.dose;
          if (m.unit) args.unit = m.unit;
          if (m.notes) args.notes = m.notes;
          append(domain, {
            id: generateId(),
            role: "assistant",
            content: "",
            source: "create",
            plan: { action: "add_medicine", args, items: [], status: "open", modelUsed: false },
          });
        }
      } catch (e) {
        finish(
          isAbort(e)
            ? { content: "Stopped reading the prescription." }
            : { content: "I couldn't read that photo on this device. Try again, or add the medicine by typing it here." },
        );
      } finally {
        scanAbortRef.current = null;
        busyRef.current = false;
        setScanning(false);
      }
    },
    [append, patch, readBill],
  );

  const changeDraft = useCallback(
    (domain: AIDomain, id: string, value: TransactionDraft) => patchDraft(domain, id, { value, error: undefined }),
    [patchDraft],
  );

  const cancelDraft = useCallback(
    (domain: AIDomain, id: string) => patchDraft(domain, id, { status: "cancelled" }),
    [patchDraft],
  );

  const confirmDraft = useCallback(
    async (domain: AIDomain, id: string) => {
      const message = threadsRef.current[domain].find((m) => m.id === id);
      const draft = message?.draft;
      if (!draft || draft.status !== "open" || !onSaveDraft) return;
      const check = validateDraft(draft.value);
      if (!check.ok) {
        patchDraft(domain, id, { error: check.error });
        return;
      }
      patchDraft(domain, id, { status: "saving", error: undefined });
      try {
        await onSaveDraft(draft.value, { categoryChanged: draft.value.categorySource === "user" });
        patchDraft(domain, id, { status: "saved" });
      } catch (e) {
        patchDraft(domain, id, { status: "open", error: e instanceof Error ? e.message : "Could not save." });
      }
    },
    [onSaveDraft, patchDraft],
  );

  const patchRule = useCallback(
    (domain: AIDomain, id: string, change: Partial<NonNullable<ChatMessage["rule"]>>) => {
      setThreads((prev) => ({
        ...prev,
        [domain]: prev[domain].map((m) => (m.id === id && m.rule ? { ...m, rule: { ...m.rule, ...change } } : m)),
      }));
    },
    [],
  );

  /**
   * "Remember that…": simple forms are read in code; anything else is put to the model, if one is
   * loaded. Either way the result is a card the user confirms, never a silent write.
   */
  const learnRule = useCallback(
    async (domain: AIDomain, text: string) => {
      const reply = (content: string, rule?: RuleProposal) =>
        append(domain, {
          id: generateId(),
          role: "assistant",
          content,
          source: "rule",
          rule: rule ? { value: rule, status: "open" } : undefined,
        });

      let proposal = proposeRuleFromText(text);
      if (!proposal && llmRef.current.status === "ready") {
        busyRef.current = true;
        try {
          const out = await llmRef.current.chat(buildRuleProposalMessages(text), () => {}, { temperature: 0, maxTokens: 120 });
          if (llmRef.current.wasAborted()) return;
          proposal = parseRuleProposalReply(out);
        } finally {
          busyRef.current = false;
        }
      }
      if (!proposal) {
        reply(TEACHING_HINT);
        return;
      }
      const check = checkProposal(proposal);
      if (!check.ok) {
        reply(`I can't save that as a rule. ${check.reason}`);
        return;
      }
      reply("Here's the rule I understood. Save it if it's right.", check.rule);
    },
    [append],
  );

  const changeRule = useCallback(
    (domain: AIDomain, id: string, value: RuleProposal) => patchRule(domain, id, { value, error: undefined }),
    [patchRule],
  );

  const dismissRule = useCallback(
    (domain: AIDomain, id: string) => patchRule(domain, id, { status: "dismissed" }),
    [patchRule],
  );

  const confirmRule = useCallback(
    async (domain: AIDomain, id: string) => {
      const rule = threadsRef.current[domain].find((m) => m.id === id)?.rule;
      if (!rule || rule.status !== "open" || !onSaveRule) return;
      const check = checkProposal(rule.value);
      if (!check.ok) {
        patchRule(domain, id, { error: check.reason });
        return;
      }
      patchRule(domain, id, { status: "saving", error: undefined, value: check.rule });
      try {
        await onSaveRule(check.rule);
        patchRule(domain, id, { status: "saved" });
      } catch (e) {
        patchRule(domain, id, { status: "open", error: e instanceof Error ? e.message : "Could not save." });
      }
    },
    [onSaveRule, patchRule],
  );

  // --- Guided creation: the model only reads words into data; code asks, plans, validates and saves. ---
  const creationRef = useRef<{ domain: AIDomain; session: Session; planId: string | null } | null>(null);

  const patchPlan = useCallback(
    (domain: AIDomain, id: string, change: Partial<PlanDraft>) => {
      setThreads((prev) => ({
        ...prev,
        [domain]: prev[domain].map((m) => (m.id === id && m.plan ? { ...m, plan: { ...m.plan, ...change } } : m)),
      }));
    },
    [],
  );

  const say = useCallback(
    (domain: AIDomain, content: string, plan?: PlanDraft) => {
      const id = generateId();
      append(domain, { id, role: "assistant", content, source: "create", plan });
      return id;
    },
    [append],
  );

  /** Shows what to do next: a question, the plan card, or the end. */
  const showTurn = useCallback(
    async (domain: AIDomain, spec: ActionSpec, turn: Turn, ctx: ParseContext, modelUsed: boolean, modelReady: boolean, intro?: string) => {
      if (turn.kind === "cancel") {
        creationRef.current = null;
        say(domain, `Okay, I won't create that ${spec.noun}.`);
        return;
      }
      if (turn.kind === "confirm") return;
      if (turn.kind === "ask") {
        creationRef.current = { domain, session: turn.session, planId: null };
        say(domain, `${intro ? `${intro} ` : ""}${turn.question}`);
        return;
      }
      // Review. The steps come from code; if a model is loaded it may suggest better ones.
      let session = turn.session;
      let usedModel = modelUsed;
      const previous = creationRef.current;
      // `modelReady` is read once per message: the status in `llmRef` lags right after a model call.
      if (spec.planned && !previous?.planId && modelReady && session.args.title) {
        const suggested =
          modelReady && session.args.title
            ? await suggestSteps((m, o) => llmRef.current.chat(m, () => {}, o), session.args.title, session.args.dueDate, ctx)
            : null;
        if (suggested && !llmRef.current.wasAborted()) {
          session = { ...session, items: suggested };
          usedModel = true;
        }
      }
      const items = session.items ?? spec.buildItems(session.args, ctx);
      const existingId = turn.changed && previous?.planId ? previous.planId : null;
      if (existingId) {
        patchPlan(domain, existingId, { args: session.args, items, error: undefined });
        creationRef.current = { domain, session, planId: existingId };
        say(domain, `Updated: ${turn.changed!.map((k) => spec.fields.find((f) => f.key === k)?.label.toLowerCase() ?? k).join(", ")}. Say "yes" to save.`);
        return;
      }
      if (turn.note) {
        say(domain, turn.note);
        return;
      }
      const planId = say(
        domain,
        `Here's the ${spec.noun}${spec.planned ? " I put together" : " I understood"}. Check it, change anything you like, then say "yes" or tap Save.`,
        { action: spec.name, args: session.args, items, status: "open", modelUsed: usedModel },
      );
      creationRef.current = { domain, session: { ...session, items }, planId };
    },
    [patchPlan, say],
  );

  /** Takes the message if it belongs to a guided creation. Returns false to let the normal pipeline answer. */
  const handleCreation = useCallback(
    async (domain: AIDomain, text: string): Promise<boolean> => {
      let active = creationRef.current;
      if (active && active.domain !== domain) {
        creationRef.current = null;
        active = null;
      }
      const ctx: ParseContext = { today: new Date(), defaultContext: context, categories: categoryOptions("expense", context) };
      const fresh = detectAction(text);
      // A plain question leaves the creation alone, so "how much did I spend?" still gets answered.
      const looksLikeQuestion = /\?\s*$/.test(text) && /^(?:what|why|how|when|where|who|which|does|do|did|is|are|can|could|should|would)\b/i.test(text);
      if (active && !fresh && looksLikeQuestion) return false;
      if (!active && !fresh) return false;

      const spec = fresh ?? actionByName(active!.session.action);
      if (!spec) return false;
      const chat = (m: Parameters<typeof llmRef.current.chat>[0], o: Parameters<typeof llmRef.current.chat>[2]) => llmRef.current.chat(m, () => {}, o);
      const modelReady = llmRef.current.status === "ready";

      busyRef.current = true;
      const thinkingId = generateId();
      try {
        if (modelReady) append(domain, { id: thinkingId, role: "assistant", content: "", source: "create", streaming: true, startedAt: performance.now() });
        let modelUsed = false;
        let turn: Turn;
        if (fresh) {
          const read = modelReady ? await readWithModel(chat, spec, text, ctx) : {};
          if (llmRef.current.wasAborted()) {
            remove(domain, thinkingId);
            return true;
          }
          modelUsed = Object.keys(read).length > 0;
          turn = startSession(spec, text, ctx, read);
        } else if (active!.session.stage === "review") {
          turn = sessionCorrect(spec, active!.session, text, ctx);
        } else {
          turn = sessionAnswer(spec, active!.session, text, ctx);
        }
        if (turn.kind === "confirm") {
          remove(domain, thinkingId);
          if (active?.planId) await confirmPlanRef.current(domain, active.planId);
          return true;
        }
        await showTurn(domain, spec, turn, ctx, modelUsed, modelReady);
        return true;
      } finally {
        remove(domain, thinkingId);
        busyRef.current = false;
      }
    },
    [append, context, remove, showTurn],
  );

  const confirmPlanRef = useRef<(domain: AIDomain, id: string) => Promise<void>>(async () => {});

  /** The card was edited: keep the creation in step so typed corrections see the same values. */
  const changePlan = useCallback(
    (domain: AIDomain, id: string, change: { args?: Args; items?: string[] }) => {
      patchPlan(domain, id, { ...change, error: undefined });
      const active = creationRef.current;
      if (active?.planId === id) {
        creationRef.current = {
          ...active,
          session: { ...active.session, args: change.args ?? active.session.args, items: change.items ?? active.session.items },
        };
      }
    },
    [patchPlan],
  );

  const cancelPlan = useCallback(
    (domain: AIDomain, id: string) => {
      patchPlan(domain, id, { status: "cancelled" });
      if (creationRef.current?.planId === id) creationRef.current = null;
    },
    [patchPlan],
  );

  const confirmPlan = useCallback(
    async (domain: AIDomain, id: string) => {
      const plan = threadsRef.current[domain].find((m) => m.id === id)?.plan;
      if (!plan || plan.status !== "open" || !onSavePlan) return;
      const spec = actionByName(plan.action);
      const check = spec?.validate(plan.args, plan.items);
      if (!spec || !check?.ok) {
        patchPlan(domain, id, { error: check && !check.ok ? check.error : "Can't save this." });
        return;
      }
      patchPlan(domain, id, { status: "saving", error: undefined });
      try {
        await onSavePlan(plan.action, plan.args, plan.items);
        patchPlan(domain, id, { status: "saved" });
        if (creationRef.current?.planId === id) creationRef.current = null;
      } catch (e) {
        patchPlan(domain, id, { status: "open", error: e instanceof Error ? e.message : "Could not save." });
      }
    },
    [onSavePlan, patchPlan],
  );
  confirmPlanRef.current = confirmPlan;

  const ask = useCallback(
    async (domain: AIDomain, rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || busyRef.current || !DOMAIN_CONFIG[domain].enabled) return;

      const history = historyFor(domain);
      append(domain, { id: generateId(), role: "user", content: question });
      if (await handleCreation(domain, question)) return;
      let planned = planAnswer({ domain, question, analytics, currency, rules, calc: !!calc, records });
      if (planned.kind === "no_data" && recount) {
        busyRef.current = true;
        try {
          const counted = await recount();
          if (counted) planned = planAnswer({ domain, question, analytics: counted, currency, rules, calc: !!calc, records });
        } catch (e) {
          console.error("[Assistant] Counting the numbers again failed:", e);
        } finally {
          busyRef.current = false;
        }
      }

      if (planned.kind === "calc" && planned.arithmetic) {
        const result = runCalc({ op: "calc", expr: planned.arithmetic }, [], { today: new Date(), currency });
        append(domain, {
          id: generateId(),
          role: "assistant",
          content: result.ok ? result.text : result.message,
          source: "calc",
          calc: result.ok ? { caption: result.caption, steps: result.steps, modelUsed: false } : undefined,
        });
        return;
      }
      if (planned.kind === "calc" && planned.spec) {
        const result = runCalc(planned.spec, records?.finance ?? [], { today: new Date(), currency });
        append(domain, {
          id: generateId(),
          role: "assistant",
          content: result.ok ? result.text : result.message,
          source: "calc",
          calc: result.ok ? { caption: result.caption, steps: result.steps, modelUsed: false, fromData: true } : undefined,
        });
        return;
      }
      if (planned.kind === "calc" && calc?.useModel && llmRef.current.status === "ready") {
        if (await runCalcFlow(domain, planned.model?.question ?? question, calc)) return;
      }
      // No calculation (or it didn't work out): the question goes the way it always has.
      const plan = planned.kind === "calc" ? planned.model : planned;
      if (!plan) return;

      if (plan.kind === "teach_rule") {
        await learnRule(domain, question);
        return;
      }
      if (plan.kind === "add_transaction") {
        await draftTransaction(domain, question);
        return;
      }
      if (plan.kind !== "model") {
        append(domain, { id: generateId(), role: "assistant", content: plan.text, source: plan.kind });
        return;
      }

      const status = llmRef.current.status;
      if (status === "unsupported") {
        append(domain, {
          id: generateId(),
          role: "assistant",
          content: `The on-device model isn't available here (${llmRef.current.unsupportedReason ?? "unsupported device"}). I can still answer simple questions about your data, like "How much did I spend this month?".`,
          source: "unavailable",
        });
        return;
      }
      if (status !== "ready" && !modelSelected) {
        append(domain, {
          id: generateId(),
          role: "assistant",
          content: "No model is selected yet. Choose one in Settings, then ask again.",
          source: "no_model",
        });
        return;
      }
      if (status !== "ready") {
        // The question waits while the chosen model loads (the screen starts the load); see resumePending.
        setPending({ domain, question: plan.question, facts: plan.facts, history, calc: planned.kind === "calc" && !!calc?.useModel });
        return;
      }
      await runModel(domain, plan.question, plan.facts, history);
    },
    [analytics, append, calc, currency, handleCreation, records, recount, runCalcFlow, runModel, draftTransaction, learnRule, modelSelected, rules],
  );

  /** Call when the model has just become ready: answers the question that was waiting. */
  const resumePending = useCallback(async () => {
    if (!pending || busyRef.current) return;
    const { domain, question, facts, history, calc: tryCalc } = pending;
    setPending(null);
    if (tryCalc && calc && (await runCalcFlow(domain, question, calc))) return;
    await runModel(domain, question, facts, history);
  }, [calc, pending, runCalcFlow, runModel]);

  useEffect(() => {
    if (pending && llm.status === "ready") void resumePending();
  }, [pending, llm.status, resumePending]);

  const cancelPending = useCallback(() => setPending(null), []);

  /** Opens a saved conversation in a tab, replacing what is there. Any half-finished creation is dropped. */
  const loadThread = useCallback((domain: AIDomain, messages: ChatMessage[]) => {
    creationRef.current = null;
    setPending(null);
    setThreads((prev) => ({ ...prev, [domain]: messages }));
  }, []);

  return {
    threads,
    messages: (domain: AIDomain) => threads[domain],
    loadThread,
    ask,
    pending,
    cancelPending,
    changeDraft,
    cancelDraft,
    confirmDraft,
    describeDraft: (d: TransactionDraft) => describeDraft(d, currency),
    changeRule,
    dismissRule,
    confirmRule,
    describeRule,
    /** What a rule would replace: its saved value when the name already has one that differs. */
    existingRule: (r: RuleProposal) => findRule?.(r.kind, r.subject),
    changePlan,
    cancelPlan,
    confirmPlan,
    describePlan: (plan: PlanDraft) => actionByName(plan.action)?.describe(plan.args) ?? "",
    scanBill,
    scanPrescription,
    stopScan,
    isBusy: llm.status === "generating" || scanning,
  };
}
