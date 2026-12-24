"use client";

import { ArrowUp, Camera, Cpu, History, Sparkles, SquarePen, Square } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAddTransaction } from "@/features/finance/hooks/mutations";
import { usePerformance } from "@/features/performance/hooks/queries";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { useAnalytics } from "@/hooks/useAnalytics";
import { generateId } from "@/lib/utils";
import type { AnalyticsResult } from "@/lib/analytics/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { CALC_MIN_PARAMS_B } from "../calc/interpret";
import { useCreationSaver } from "../creation/use-creation-saver";
import { DOMAIN_CONFIG, LLM_MODELS, parseDomain } from "../constants";
import { useClearAIChats, useDeleteAIChat, useSaveAIChat, useSaveAIFocus, useSaveAINarrative, useUpsertAIMemory } from "../hooks/mutations";
import { useAIChats, useAIFocus, useAIMemory, useAINarratives, useCalcRows } from "../hooks/queries";
import { fromStored, isSettled, newRecord, toStored } from "../utils/chat-history";
import { describeRule, type RuleProposal } from "../utils/rule-learning";
import { buildRuleSet } from "../utils/rules-apply";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useAssistantChat } from "../hooks/use-assistant-chat";
import { useLLM } from "../hooks/use-llm";
import { useVoiceInput } from "../hooks/use-voice-input";
import { useVoiceOutput } from "../hooks/use-voice-output";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { useNarrativeGenerator } from "../hooks/use-narrative-generator";
import type { AIDomain } from "../types";
import type { AnalyticsInput } from "../utils/ai-context";
import type { TransactionDraft } from "../utils/transaction-draft";
import { BillScanner, type ScannerKind } from "./bill-scanner";
import { ChatHistoryScreen } from "./chat-history-screen";
import { ChatThread } from "./chat-thread";
import { SpeakToggle, VoiceButton, VoiceStatusLine } from "./voice-button";
import { ModelStatusCard } from "./model-status-card";
import { useFreshAnalytics } from "../hooks/use-fresh-analytics";
import { SuggestionCarousel } from "./suggestion-carousel";

const DOMAINS = Object.keys(DOMAIN_CONFIG) as AIDomain[];

/** Starter phrases for creating things by chat. Tapping one fills the box; nothing is sent until the person sends it. */
const CREATE_HINTS: Record<AIDomain, string[]> = {
  finance: ["Add expense 450 lunch", "Save 50,000 for a bike by June", "Set a budget for food", "Add income 85,000 salary"],
  health: ["I ran 5 km in 28 minutes", "Add medicine", "Log my weight 72 kg", "I slept 7 hours last night"],
  performance: ["Create a goal to learn guitar by next month", "Start a habit to meditate", "Add an event: got promoted", "Add a review for this week"],
};

/**
 * The assistant: a domain switcher, a chat thread and the on-device model setup.
 * The domain and a starting question live in the URL (`?domain=finance&q=...`), so dashboard
 * cards can deep-link here. Each tab holds one open conversation; finished exchanges are saved on this device (see the history sheet).
 */
export function AssistantScreen() {
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const searchParams = useSearchParams();
  const domain = parseDomain(searchParams.get("domain"));
  const config = DOMAIN_CONFIG[domain];

  const email = useCurrentEmail();
  useFreshAnalytics(email);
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
  const scanTipsSeen = usePrefs((p) => p.aiScanTipsSeen).data ?? false;
  const rxTipsSeen = usePrefs((p) => p.aiRxTipsSeen).data ?? false;
  const updatePrefs = useUpdatePrefs();
  // The camera opens for a bill (Finance) or a printed prescription (Health).
  const [scanKind, setScanKind] = useState<ScannerKind | null>(null);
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

  /** Writes a confirmed draft through the same mutation as the add form; this screen owns the toasts. */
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

  /** Stores a rule the user confirmed on a card; this screen owns the toasts. */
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
    modelSelected: !!modelId,
    analytics,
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
    blocked: chat.isBusy || !!chat.pending,
    currency,
    save: (input) => saveNarrative.mutateAsync(input),
    saveFocus: (input) => saveFocus.mutateAsync(input),
  });

  const [explainOpen, setExplainOpen] = useState(false);
  const [draft, setDraft] = useState("");

  // Saved conversations: one open per tab, written to this device a moment after each exchange settles.
  const { chats } = useAIChats(email ?? undefined);
  const { mutate: saveChat } = useSaveAIChat();
  const deleteChat = useDeleteAIChat();
  const clearChats = useClearAIChats();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeIds, setActiveIds] = useState<Partial<Record<AIDomain, string>>>({});
  const createdAtRef = useRef<Record<string, number>>({});
  const savedSigRef = useRef<Record<string, string>>({});

  const modelLabel = LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId)?.label ?? "the model";
  const messages = chat.messages(domain);

  // Writes the open conversation now. Called after a short pause, and straight away before it would be
  // lost (new chat, opening another one, leaving the screen), so the last reply is never dropped.
  const latest = useRef({ email, domain, messages, activeIds });
  latest.current = { email, domain, messages, activeIds };
  const persist = useCallback(() => {
    const { email: who, domain: tab, messages: thread, activeIds: ids } = latest.current;
    if (!who || !isSettled(thread)) return;
    let id = ids[tab];
    if (!id) {
      id = generateId();
      createdAtRef.current[id] = Date.now();
      latest.current = { ...latest.current, activeIds: { ...ids, [tab]: id } };
      setActiveIds((prev) => ({ ...prev, [tab]: id }));
    }
    const record = newRecord(id, who, tab, thread, createdAtRef.current[id] ?? Date.now());
    const signature = JSON.stringify(record.messages);
    if (savedSigRef.current[id] === signature) return;
    savedSigRef.current[id] = signature;
    saveChat(record);
  }, [saveChat]);
  useEffect(() => {
    if (!email || !isSettled(messages)) return;
    const timer = setTimeout(persist, 300);
    return () => clearTimeout(timer);
  }, [messages, email, domain, activeIds, persist]);
  useEffect(() => persist, [persist]);

  const openChat = (record: (typeof chats)[number]) => {
    persist();
    const target = record.domain as AIDomain;
    const restored = fromStored(record);
    createdAtRef.current[record.id] = record.createdAt;
    savedSigRef.current[record.id] = JSON.stringify(toStored(restored));
    setActiveIds((prev) => ({ ...prev, [target]: record.id }));
    chat.loadThread(target, restored);
    if (target !== domain) router.replace(`/assistant?domain=${target}`);
    setHistoryOpen(false);
  };
  const newChat = () => {
    persist();
    speech.stop();
    setActiveIds((prev) => ({ ...prev, [domain]: undefined }));
    chat.loadThread(domain, []);
    setHistoryOpen(false);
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

  // Keep the newest message in view, unless the person scrolled up to read something earlier.
  const bodyRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const lastId = messages[messages.length - 1]?.id;
  const lastText = messages[messages.length - 1]?.content;
  const lastMessage = messages[messages.length - 1];
  const lastHasCard = !!(lastMessage?.plan || lastMessage?.draft || lastMessage?.rule);
  // Cards that arrive together (the medicines on a prescription) are shown from the first one, with the
  // message that introduces them. A number, so editing a card does not scroll the page.
  const batchStart = (() => {
    const isCard = (i: number) => !!(messages[i].plan || messages[i].draft || messages[i].rule);
    let first = messages.length - 1;
    if (first < 0 || !isCard(first)) return first;
    while (first > 0 && isCard(first - 1)) first--;
    if (first > 0 && messages[first - 1].role === "assistant" && messages[first - 1].content) first--;
    return first;
  })();
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    // An empty tab shows the starter list from the top; a conversation follows the newest message.
    if (messages.length === 0) el.scrollTo({ top: 0 });
    else if (lastHasCard) {
      // A card can be taller than the screen: show where it starts, not its bottom edge.
      const rows = el.querySelectorAll('[data-cy="chat-message"]');
      (rows[batchStart] as HTMLElement | undefined)?.scrollIntoView({ block: "start" });
    } else if (stickRef.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages.length, lastId, lastText, lastHasCard, batchStart]);
  const modelReady = llm.status === "ready" || llm.status === "generating";
  const showUnsupported = llm.status === "unsupported" && explainOpen;

  // A question that needs the model waits while the model chosen in Settings loads.
  const { status: llmStatus, load: loadModel } = llm;
  const waiting = chat.pending !== null;
  useEffect(() => {
    if (waiting && modelId && llmStatus === "idle") void loadModel(modelId);
  }, [waiting, modelId, llmStatus, loadModel]);

  const setDomain = (next: AIDomain) => router.replace(`/assistant?domain=${next}`);

  // A deep link (?q=...) asks its question once, then the param is dropped so a refresh doesn't repeat it.
  const askedFromUrl = useRef(false);
  const urlQuestion = searchParams.get("q");
  useEffect(() => {
    if (askedFromUrl.current || !urlQuestion || analytics === undefined) return;
    askedFromUrl.current = true;
    void chat.ask(domain, urlQuestion);
    router.replace(`/assistant?domain=${domain}`);
  }, [urlQuestion, analytics, chat, domain, router]);

  const spokenRef = useRef(false);
  const submit = (question: string, spoken = false) => {
    if (!question.trim() || chat.isBusy) return;
    spokenRef.current = spoken;
    setDraft("");
    speech.stop();
    void chat.ask(domain, question);
  };

  // Voice: what is said is sent like typed text; replies are read aloud only after the person spoke.
  const speech = useVoiceOutput();
  const speakReplies = usePrefs((p) => p.aiSpeakReplies).data ?? true;
  const voice = useVoiceInput({ onText: (text) => submit(text, true) });
  const lastSpokenRef = useRef<string | null>(null);
  useEffect(() => {
    if (!speakReplies || !spokenRef.current) return;
    const last = [...messages].reverse().find((m) => m.role === "assistant" && !m.streaming && m.content.trim());
    if (!last || last.id === lastSpokenRef.current) return;
    lastSpokenRef.current = last.id;
    const plan = last.plan ? ` ${chat.describePlan(last.plan)}. Say yes to save it, or tell me what to change.` : "";
    speech.speak(`${last.content}${plan}`);
  }, [messages, speakReplies, speech, chat]);

  if (historyOpen) {
    return (
      <ChatHistoryScreen
        onBack={() => setHistoryOpen(false)}
        chats={chats}
        activeId={activeIds[domain] ?? null}
        busy={chat.isBusy}
        onOpen={openChat}
        onNew={newChat}
        onDelete={(id) => void removeChat(id)}
        onClearAll={() => void removeAllChats()}
      />
    );
  }

  return (
    <div
      // On phones the floating bottom bar sits over the page, so reserve room for it (like other screens).
      className={`flex h-full flex-col overflow-hidden px-4 pt-4 lg:px-6 lg:pt-6 ${isMobile ? "pb-dock" : ""}`}
      data-cy="assistant-page"
    >
      <PageHeader
        title="Assistant"
        description="Private answers from your own data"
        className="mb-4 lg:mb-6"
        action={
          <div className="-my-1.5 flex shrink-0 items-center">
            {voice.status !== "unavailable" && speech.canSpeak && (
              <SpeakToggle on={speakReplies} speaking={speech.speaking} onToggle={() => updatePrefs.mutate({ aiSpeakReplies: !speakReplies })} />
            )}
            <Button variant="ghost" size="icon" className="size-11" aria-label="Chat history" data-cy="assistant-history" onClick={() => setHistoryOpen(true)}>
              <History className="size-5" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" className="size-11" aria-label="New chat" data-cy="assistant-new-chat" disabled={chat.isBusy || messages.length === 0} onClick={newChat}>
              <SquarePen className="size-5" aria-hidden="true" />
            </Button>
          </div>
        }
      />

      <Tabs value={domain} onValueChange={(v) => setDomain(parseDomain(v))} className="shrink-0">
        <TabsList aria-label="Topic" className="h-12 w-full p-1">
          {DOMAINS.map((d) => (
            <TabsTrigger key={d} value={d} className="h-full flex-1 text-sm" data-cy={`assistant-tab-${d}`}>
              {DOMAIN_CONFIG[d].label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div
        ref={bodyRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
        className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-4"
        data-cy="assistant-body"
      >
        {!config.enabled ? (
          <div className="rounded-xl border p-4 text-sm" data-cy="assistant-coming-next">
            <p className="font-medium">{config.label} questions are coming next.</p>
            <p className="text-muted-foreground">{config.description}. Finance is ready to try now.</p>
          </div>
        ) : (
          <>
            {messages.length === 0 ? (
              !modelId && llm.status !== "unsupported" ? (
                // No model chosen yet: only the model prompt, filling the screen. Suggestions come after.
                <div className="h-full" data-cy="assistant-empty">
                  <div className="h-full" data-cy="assistant-model-fallback">
                    <EmptyState
                      centered
                      icon={Cpu}
                      title="Choose a model to start"
                      description="Pick the model that answers on your device. It downloads once."
                      action={{
                        label: "Choose a model",
                        onClick: () => router.push("/settings/assistant?tab=model"),
                        dataCy: "assistant-choose-model",
                      }}
                    />
                  </div>
                </div>
              ) : (
                // A model is chosen: the greeting takes the open space, the suggestions loop underneath.
                <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col gap-4 md:gap-6 lg:max-w-4xl" data-cy="assistant-empty">
                  <div className="relative flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center md:gap-4 md:py-4">
                    {/* A soft glow behind the icon, so the greeting has presence without a box around it */}
                    <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/12 blur-3xl" />
                    <span className="icon-tile relative size-14 rounded-2xl text-primary-emphasis md:size-20 md:rounded-3xl" aria-hidden="true">
                      <Sparkles className="size-7 md:size-9" strokeWidth={1.75} />
                    </span>
                    <div className="relative space-y-1.5">
                      <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Ask about your {config.label.toLowerCase()}</h2>
                      <p className="text-sm text-muted-foreground md:text-base">{config.description}</p>
                    </div>
                  </div>
                  <SuggestionCarousel
                    asks={config.prompts}
                    creates={CREATE_HINTS[domain]}
                    onAsk={(prompt) => submit(prompt)}
                    onCreate={(hint) => setDraft(hint)}
                  />
                </div>
              )
            ) : (
              <ChatThread
                messages={messages}
                domain={domain}
                domainLabel={config.label}
                dataUpdatedAt={analytics?.updatedAt || undefined}
                describeDraft={chat.describeDraft}
                onDraftChange={(id, d) => chat.changeDraft(domain, id, d)}
                onDraftConfirm={(id) => void chat.confirmDraft(domain, id)}
                onDraftCancel={(id) => chat.cancelDraft(domain, id)}
                onStopScan={chat.stopScan}
                describeRule={chat.describeRule}
                existingRule={chat.existingRule}
                onRuleChange={(id, r) => chat.changeRule(domain, id, r)}
                onRuleSave={(id) => void chat.confirmRule(domain, id)}
                onRuleDismiss={(id) => chat.dismissRule(domain, id)}
                describePlan={chat.describePlan}
                onPlanChange={(id, change) => chat.changePlan(domain, id, change)}
                onPlanConfirm={(id) => void chat.confirmPlan(domain, id)}
                onPlanCancel={(id) => chat.cancelPlan(domain, id)}
              />
            )}

            {llm.status === "loading" && <ModelStatusCard kind="loading" modelLabel={modelLabel} progress={llm.progress} />}
            {llm.status === "error" && llm.error && (
              <ModelStatusCard
                kind="error"
                message={llm.error}
                onRetry={modelId ? () => void llm.load(modelId) : undefined}
                waitingQuestion={chat.pending?.question}
                onCancelWaiting={chat.cancelPending}
              />
            )}
            {showUnsupported && llm.unsupportedReason && (
              <ModelStatusCard kind="unsupported" reason={llm.unsupportedReason} />
            )}
          </>
        )}
      </div>

      {config.enabled && (
        <div className="shrink-0 space-y-2 pb-1 pt-2">
          {voice.status !== "unavailable" && (
            <VoiceStatusLine status={voice.status} model={voice.model} error={voice.error} progress={voice.progress} onDownload={() => void voice.downloadModel()} onNotNow={voice.cancel} />
          )}
          <div className="flex items-end gap-1 rounded-3xl border bg-card p-1.5 shadow-sm transition-shadow focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
            {(domain === "finance" || domain === "health") && (
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 rounded-full"
                aria-label={domain === "health" ? "Scan a prescription" : "Scan a bill"}
                data-cy="assistant-scan"
                data-cy-kind={domain === "health" ? "prescription" : "bill"}
                disabled={chat.isBusy}
                onClick={() => setScanKind(domain === "health" ? "prescription" : "bill")}
              >
                <Camera className="size-5" aria-hidden="true" />
              </Button>
            )}
            <Textarea
              data-cy="assistant-input"
              aria-label="Ask a question"
              value={draft}
              rows={1}
              className="max-h-32 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-3 text-base shadow-none field-sizing-content focus-visible:ring-0 dark:bg-transparent md:text-sm"
              placeholder={`Ask about your ${config.label.toLowerCase()}`}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(draft);
                }
              }}
            />
            <VoiceButton status={voice.status} level={voice.level} disabled={chat.isBusy} onStart={() => void voice.start()} onStop={voice.stop} />
            {llm.status === "generating" ? (
              <Button size="icon" variant="outline" className="size-11 shrink-0 rounded-full" data-cy="assistant-stop" onClick={llm.abort}>
                <Square className="size-4" aria-hidden="true" />
                <span className="sr-only">Stop</span>
              </Button>
            ) : (
              <Button size="icon" className="size-11 shrink-0 rounded-full" data-cy="assistant-send" disabled={!draft.trim() || chat.isBusy} onClick={() => submit(draft)}>
                <ArrowUp className="size-5" aria-hidden="true" />
                <span className="sr-only">Send</span>
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2 text-xs text-muted-foreground">
            <span data-cy="assistant-disclaimer">
              AI can make mistakes. Not financial or medical advice.
            </span>
            {llm.status === "unsupported" && !showUnsupported && (
              <button
                type="button"
                className="min-h-8 underline underline-offset-2"
                data-cy="assistant-open-setup"
                onClick={() => setExplainOpen(true)}
              >
                Why can&apos;t I use the model?
              </button>
            )}
            {modelReady && (
              <button
                type="button"
                className="min-h-8 underline underline-offset-2"
                data-cy="assistant-unload"
                disabled={llm.status === "generating"}
                onClick={() => void llm.unload()}
              >
                Free up memory
              </button>
            )}
          </div>
        </div>
      )}
      <BillScanner
        kind={scanKind ?? "bill"}
        open={scanKind !== null}
        tipsSeen={scanKind === "prescription" ? rxTipsSeen : scanTipsSeen}
        onTipsSeen={() => updatePrefs.mutate(scanKind === "prescription" ? { aiRxTipsSeen: true } : { aiScanTipsSeen: true })}
        onCancel={() => setScanKind(null)}
        onCapture={(image, metrics) => {
          const kind = scanKind;
          setScanKind(null);
          if (kind === "prescription") void chat.scanPrescription("health", image, metrics);
          else void chat.scanBill("finance", image, metrics);
        }}
      />
    </div>
  );
}
