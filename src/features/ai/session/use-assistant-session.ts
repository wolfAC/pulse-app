import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAddTransaction } from "@/features/finance/hooks/mutations";
import { usePerformance } from "@/features/performance/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { useAnalytics } from "@/hooks/useAnalytics";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";
import type { AnalyticsResult } from "@/lib/analytics/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { generateId } from "@/lib/utils";

import { CALC_MIN_PARAMS_B } from "../calc/interpret";
import { DOMAIN_CONFIG, LLM_MODELS } from "../constants";
import { useCreationSaver } from "../creation/use-creation-saver";
import { useClearAIChats, useDeleteAIChat, useSaveAIChat, useSaveAIFocus, useSaveAINarrative, useUpsertAIMemory } from "../hooks/mutations";
import { useAIChats, useAIFocus, useAIMemory, useAINarratives, useCalcRows, useSearchRows } from "../hooks/queries";
import { useAssistantChat } from "../hooks/use-assistant-chat";
import { useFreshAnalytics } from "../hooks/use-fresh-analytics";
import { useLLM } from "../hooks/use-llm";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { useNarrativeGenerator } from "../hooks/use-narrative-generator";
import type { AIDomain } from "../types";
import type { AnalyticsInput } from "../utils/ai-context";
import { fromStored, isSettled, newRecord, toStored } from "../utils/chat-history";
import { describeRule, type RuleProposal } from "../utils/rule-learning";
import { buildRuleSet } from "../utils/rules-apply";
import type { TransactionDraft } from "../utils/transaction-draft";
import { useAnswerNotice } from "./use-answer-notice";

const DOMAINS = Object.keys(DOMAIN_CONFIG) as AIDomain[];
/** The model takes about its own size in memory, so away from the assistant it is let go after a while. */
const RELEASE_AFTER_MS = 5 * 60 * 1000;

/**
 * Everything of the assistant that has to outlive its screen: the model, the conversations, the answer being written and
 * saving them. AssistantHost runs it in the app's frame, so going to another screen interrupts nothing.
 */
export function useAssistantSession() {
  /** The topic on screen, or null while another screen is open. */
  const [view, setView] = useState<AIDomain | null>(null);
  const email = useCurrentEmail();
  // The screen keeps the numbers fresh; away from it only the answer that is still running needs them.
  useFreshAnalytics(view ? email : null);
  const { result: baseAnalytics } = useAnalytics(email ?? undefined);
  const { reviews } = usePerformance({ userEmail: email ?? undefined });
  const analytics = useMemo<(AnalyticsResult & Pick<AnalyticsInput, "reviewNotes">) | null | undefined>(() => {
    if (!baseAnalytics) return baseAnalytics;
    const latest = [...reviews].sort((a, b) => b.createdAt - a.createdAt)[0];
    return {
      ...baseAnalytics,
      reviewNotes: latest
        ? { highlights: latest.highlights, blockers: latest.blockers, improvements: latest.improvements }
        : null,
    };
  }, [baseAnalytics, reviews]);
  const reviewNotes = analytics?.reviewNotes ?? null;
  const recount = useCallback(
    async () => (email ? { ...(await analyticsWorkerManager.refreshStats(email)), reviewNotes } : null),
    [email, reviewNotes],
  );
  const currency = usePrefs((p) => p.currency).data;

  const recovery = useModelRecovery();
  const llm = useLLM({
    onLoadStart: recovery.onLoadStart,
    onLoadSuccess: recovery.onLoadSuccess,
    onLoadError: recovery.onLoadError,
  });
  const chosenModelId = usePrefs((p) => p.aiModelId).data ?? null;
  const downloadedModelId = usePrefs((p) => p.aiDownloadedModelId).data ?? null;
  // Settings counts the f16 and f32 builds of a model as one download, but they are cached under
  // different ids. Load the build that is on the device, or the model is downloaded a second time.
  const modelId = useMemo(() => {
    const family = (id: string | null) => LLM_MODELS.find((m) => m.id === id || m.f32Id === id);
    const chosen = family(chosenModelId);
    return chosen && family(downloadedModelId) === chosen ? downloadedModelId : chosenModelId;
  }, [chosenModelId, downloadedModelId]);
  const activeContext = usePrefs((p) => p.activeContext).data;
  const addTransaction = useAddTransaction();
  const upsertMemory = useUpsertAIMemory();
  const { entries: memory } = useAIMemory(email ?? undefined);
  const rules = useMemo(() => buildRuleSet(memory), [memory]);
  // A work/personal switch the user turned on wins; "all" falls back to the context they taught.
  const draftContext: "work" | "personal" =
    activeContext === "work" || activeContext === "personal" ? activeContext : (rules.defaults.context ?? "personal");
  const categoryRules = useMemo(
    () => Object.fromEntries(memory.filter((m) => m.kind === "category_rule").map((m) => [m.subject, m.content])),
    [memory],
  );

  /** Writes a confirmed draft through the same mutation as the add form; the session owns the toasts. */
  const saveDraft = async (draft: TransactionDraft) => {
    if (!email) throw new Error("Sign in to save transactions.");
    try {
      await addTransaction.mutateAsync({
        userEmail: email,
        type: draft.type,
        amount: draft.amount,
        category: draft.category,
        note: draft.note || undefined,
        counterParty: draft.counterParty || undefined,
        source: "manual",
        transactionDate: new Date(draft.date).toISOString(),
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to add transaction",
        description: error instanceof Error ? error.message : "Something went wrong while saving the transaction.",
      });
      throw error;
    }
    toast({ title: "Transaction added", description: "Your transaction has been saved." });

    // Remember a category the user chose themselves, so the same merchant is filled in next time.
    if (draft.categorySource === "user" && draft.counterParty?.trim()) {
      try {
        await upsertMemory.mutateAsync({
          userEmail: email,
          kind: "category_rule",
          subject: draft.counterParty,
          content: draft.category,
        });
        toast({ title: "Rule saved", description: `${draft.counterParty} will be filed under ${draft.category}.` });
      } catch {
        toast({ variant: "destructive", title: "Couldn't save the category rule", description: "The transaction itself was saved." });
      }
    }
  };

  /** Stores a rule the user confirmed on a card; the session owns the toasts. */
  const saveRule = async (rule: RuleProposal) => {
    if (!email) throw new Error("Sign in to save rules.");
    try {
      await upsertMemory.mutateAsync({ userEmail: email, kind: rule.kind, subject: rule.subject, content: rule.content });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Couldn't save the rule",
        description: error instanceof Error ? error.message : "Something went wrong while saving the rule.",
      });
      throw error;
    }
    toast({ title: "Rule saved", description: describeRule(rule) });
  };

  const findRule = (kind: RuleProposal["kind"], subject: string) => {
    const key = subject.trim().toLowerCase().replace(/\s+/g, " ");
    return memory.find((m) => m.kind === kind && m.subject === key)?.content;
  };

  const { rows: calcRows } = useCalcRows(email ?? undefined);
  const searchRows = useSearchRows(email ?? undefined);
  const records = useMemo(() => ({ finance: calcRows, health: searchRows.health, performance: searchRows.performance }), [calcRows, searchRows.health, searchRows.performance]);
  /** The first month there is something to answer from, by topic ("YYYY-MM"). */
  const since = useMemo(() => {
    const first = (rows?: readonly { date: string }[]) => rows?.reduce<string | undefined>((a, r) => (a && a <= r.date ? a : r.date), undefined)?.slice(0, 7);
    return { finance: first(records.finance), health: first(records.health), performance: first(records.performance) };
  }, [records]);
  // Categories the model may pick from: the user's own, most used first.
  const calcCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of calcRows ?? []) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [calcRows]);
  // Smaller models misread too many questions to be trusted with calculations (measured, see
  // CALC_MIN_PARAMS_B); they still get plain arithmetic, which needs no model.
  const calcModelOk = (LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId)?.paramsB ?? 0) >= CALC_MIN_PARAMS_B;
  const calc = useMemo(
    () => (calcRows ? { rows: calcRows, categories: calcCategories, useModel: calcModelOk } : undefined),
    [calcRows, calcCategories, calcModelOk],
  );

  const savePlan = useCreationSaver(email, draftContext);

  const chat = useAssistantChat({
    llm,
    calc,
    records,
    modelSelected: !!modelId,
    analytics,
    recount,
    currency,
    categoryRules,
    context: draftContext,
    rules,
    onSaveDraft: saveDraft,
    onSaveRule: saveRule,
    onSavePlan: savePlan,
    findRule,
  });

  const { narratives } = useAINarratives(email ?? undefined);
  const saveNarrative = useSaveAINarrative();
  const { focus } = useAIFocus(email ?? undefined);
  const saveFocus = useSaveAIFocus();
  useNarrativeGenerator({
    llm,
    analytics,
    email: email ?? undefined,
    narratives,
    focus,
    // Summaries nobody asked for are only written while the assistant is open.
    blocked: !view || chat.isBusy || !!chat.pending,
    currency,
    save: (input) => saveNarrative.mutateAsync(input),
    saveFocus: (input) => saveFocus.mutateAsync(input),
  });

  // Saved conversations: one open per tab, written to this device a moment after each exchange settles.
  const { chats } = useAIChats(email ?? undefined);
  const { mutate: saveChat } = useSaveAIChat();
  const deleteChat = useDeleteAIChat();
  const clearChats = useClearAIChats();
  const [activeIds, setActiveIds] = useState<Partial<Record<AIDomain, string>>>({});
  const createdAtRef = useRef<Record<string, number>>({});
  const savedSigRef = useRef<Record<string, string>>({});

  const modelLabel = LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId)?.label ?? "the model";

  // Writes a topic's open conversation now and returns its id. Called after a short pause, and straight away before it would
  // be lost (new chat, opening another one, signing out), so the last reply is never dropped.
  const latest = useRef({ email, chat, activeIds });
  latest.current = { email, chat, activeIds };
  const persist = useCallback(
    (tab: AIDomain): string | undefined => {
      const { email: who, chat: current, activeIds: ids } = latest.current;
      const thread = current.messages(tab);
      if (!who || !isSettled(thread)) return ids[tab];
      let id = ids[tab];
      if (!id) {
        id = generateId();
        createdAtRef.current[id] = Date.now();
        latest.current = { ...latest.current, activeIds: { ...ids, [tab]: id } };
        setActiveIds((prev) => ({ ...prev, [tab]: id }));
      }
      const record = newRecord(id, who, tab, thread, createdAtRef.current[id] ?? Date.now());
      const signature = JSON.stringify(record.messages);
      if (savedSigRef.current[id] !== signature) {
        savedSigRef.current[id] = signature;
        saveChat(record);
      }
      return id;
    },
    [saveChat],
  );
  const persistAll = useCallback(() => DOMAINS.forEach((d) => persist(d)), [persist]);
  const { finance, health, performance: work } = chat.threads;
  useEffect(() => {
    if (!email) return;
    const timer = setTimeout(persistAll, 300);
    return () => clearTimeout(timer);
  }, [finance, health, work, email, persistAll]);
  useEffect(() => persistAll, [persistAll]);

  const openChat = (record: (typeof chats)[number]) => {
    const target = record.domain as AIDomain;
    persist(target);
    const restored = fromStored(record);
    createdAtRef.current[record.id] = record.createdAt;
    savedSigRef.current[record.id] = JSON.stringify(toStored(restored));
    setActiveIds((prev) => ({ ...prev, [target]: record.id }));
    chat.loadThread(target, restored);
  };
  const newChat = (domain: AIDomain) => {
    persist(domain);
    setActiveIds((prev) => ({ ...prev, [domain]: undefined }));
    chat.loadThread(domain, []);
  };
  const removeChat = async (id: string) => {
    try {
      await deleteChat.mutateAsync(id);
    } catch (error) {
      toast({ variant: "destructive", title: "Couldn't delete the conversation", description: error instanceof Error ? error.message : "Something went wrong." });
      return;
    }
    for (const d of DOMAINS) {
      if (activeIds[d] === id) {
        setActiveIds((prev) => ({ ...prev, [d]: undefined }));
        chat.loadThread(d, []);
      }
    }
    toast({ title: "Conversation deleted", description: "It was removed from this device." });
  };
  const removeAllChats = async () => {
    if (!email) return;
    try {
      await clearChats.mutateAsync(email);
    } catch (error) {
      toast({ variant: "destructive", title: "Couldn't delete the conversations", description: error instanceof Error ? error.message : "Something went wrong." });
      return;
    }
    setActiveIds({});
    for (const d of DOMAINS) chat.loadThread(d, []);
    toast({ title: "History cleared", description: "All conversations were removed from this device." });
  };

  // A question that needs the model waits while the model chosen in Settings loads.
  const { status: llmStatus, load: loadModel, unload: unloadModel } = llm;
  const waiting = chat.pending !== null;
  useEffect(() => {
    if (waiting && modelId && llmStatus === "idle") void loadModel(modelId);
  }, [waiting, modelId, llmStatus, loadModel]);

  const busy = chat.isBusy || waiting;
  useEffect(() => {
    if (view || busy || llmStatus !== "ready") return;
    const timer = setTimeout(() => void unloadModel(), RELEASE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [view, busy, llmStatus, unloadModel]);

  useAnswerNotice({ threads: chat.threads, busy, view, persist });

  return { analytics, since, llm, chat, modelId, modelLabel, chats, activeIds, openChat, newChat, removeChat, removeAllChats, setView };
}

export type AssistantSession = ReturnType<typeof useAssistantSession>;
