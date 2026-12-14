"use client";

import { Camera } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAddTransaction } from "@/features/finance/hooks/mutations";
import { usePerformance } from "@/features/performance/hooks/queries";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { useAnalytics } from "@/hooks/useAnalytics";
import type { AnalyticsResult } from "@/lib/analytics/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { CALC_MIN_PARAMS_B } from "../calc/interpret";
import { DOMAIN_CONFIG, LLM_MODELS, parseDomain } from "../constants";
import { useSaveAINarrative, useUpsertAIMemory } from "../hooks/mutations";
import { useAIMemory, useAINarratives, useCalcRows } from "../hooks/queries";
import { describeRule, type RuleProposal } from "../utils/rule-learning";
import { buildRuleSet } from "../utils/rules-apply";
import { useAssistantChat } from "../hooks/use-assistant-chat";
import { useLLM } from "../hooks/use-llm";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { useNarrativeGenerator } from "../hooks/use-narrative-generator";
import type { AIDomain } from "../types";
import type { AnalyticsInput } from "../utils/ai-context";
import type { TransactionDraft } from "../utils/transaction-draft";
import { BillScanner } from "./bill-scanner";
import { ChatThread } from "./chat-thread";
import { ModelStatusCard } from "./model-status-card";

const DOMAINS = Object.keys(DOMAIN_CONFIG) as AIDomain[];

/**
 * The assistant: a domain switcher, a chat thread and the on-device model setup.
 * The domain and a starting question live in the URL (`?domain=finance&q=...`), so dashboard
 * cards can deep-link here. Chat threads are transient UI state.
 */
export function AssistantScreen() {
  const router = useRouter();
  const { isMobile } = useMobileContext();
  const searchParams = useSearchParams();
  const domain = parseDomain(searchParams.get("domain"));
  const config = DOMAIN_CONFIG[domain];

  const email = useCurrentEmail();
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
  const modelId = usePrefs((p) => p.aiModelId).data ?? null;
  const scanTipsSeen = usePrefs((p) => p.aiScanTipsSeen).data ?? false;
  const updatePrefs = useUpdatePrefs();
  const [scanOpen, setScanOpen] = useState(false);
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
    findRule,
  });

  const { narratives } = useAINarratives(email ?? undefined);
  const saveNarrative = useSaveAINarrative();
  useNarrativeGenerator({
    llm,
    analytics,
    email: email ?? undefined,
    narratives,
    blocked: chat.isBusy || !!chat.pending,
    currency,
    save: (input) => saveNarrative.mutateAsync(input),
  });

  const [explainOpen, setExplainOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const modelLabel = LLM_MODELS.find((m) => m.id === modelId || m.f32Id === modelId)?.label ?? "the model";
  const messages = chat.messages(domain);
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

  const submit = (question: string) => {
    if (!question.trim() || chat.isBusy) return;
    setDraft("");
    void chat.ask(domain, question);
  };

  return (
    <div
      // On phones the floating bottom bar sits over the page, so reserve room for it (like other screens).
      className={`flex h-full flex-col overflow-hidden px-4 pt-4 lg:px-6 lg:pt-6 ${isMobile ? "pb-dock" : ""}`}
      data-cy="assistant-page"
    >
      <PageHeader title="Assistant" description="Ask about your data. It runs on your device; nothing leaves it." />

      <Tabs value={domain} onValueChange={(v) => setDomain(parseDomain(v))} className="shrink-0">
        <TabsList aria-label="Topic">
          {DOMAINS.map((d) => (
            <TabsTrigger key={d} value={d} data-cy={`assistant-tab-${d}`}>
              {DOMAIN_CONFIG[d].label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pb-4" data-cy="assistant-body">
        {!config.enabled ? (
          <div className="rounded-xl border p-4 text-sm" data-cy="assistant-coming-next">
            <p className="font-medium">{config.label} questions are coming next.</p>
            <p className="text-muted-foreground">{config.description}. Finance is ready to try now.</p>
          </div>
        ) : (
          <>
            {messages.length === 0 ? (
              <div className="space-y-3" data-cy="assistant-empty">
                <p className="text-sm text-muted-foreground">{config.description}. Try one of these:</p>
                <div className="flex flex-wrap gap-2">
                  {config.prompts.map((prompt) => (
                    <Button
                      key={prompt}
                      size="sm"
                      variant="outline"
                      className="h-auto whitespace-normal py-1.5 text-left"
                      data-cy="assistant-suggestion"
                      onClick={() => submit(prompt)}
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </div>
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
                describeRule={chat.describeRule}
                existingRule={chat.existingRule}
                onRuleChange={(id, r) => chat.changeRule(domain, id, r)}
                onRuleSave={(id) => void chat.confirmRule(domain, id)}
                onRuleDismiss={(id) => chat.dismissRule(domain, id)}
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
        <div className="shrink-0 space-y-2 border-t bg-background py-3">
          <div className="flex items-end gap-2">
            <Textarea
              data-cy="assistant-input"
              aria-label="Ask a question"
              value={draft}
              rows={1}
              className="min-h-10 resize-none"
              placeholder={`Ask about your ${config.label.toLowerCase()}`}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(draft);
                }
              }}
            />
            {domain === "finance" && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Scan a bill"
                data-cy="assistant-scan"
                disabled={chat.isBusy}
                onClick={() => setScanOpen(true)}
              >
                <Camera className="size-5" aria-hidden="true" />
              </Button>
            )}
            {llm.status === "generating" ? (
              <Button variant="outline" data-cy="assistant-stop" onClick={llm.abort}>
                Stop
              </Button>
            ) : (
              <Button data-cy="assistant-send" disabled={!draft.trim() || chat.isBusy} onClick={() => submit(draft)}>
                Send
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span data-cy="assistant-disclaimer">
              Answers come from your own data and can be wrong. This is not financial, tax or medical advice.
            </span>
            {!modelReady && llm.status !== "unsupported" && !modelId && (
              <Link
                href="/settings#assistant-model"
                className="underline underline-offset-2"
                data-cy="assistant-open-settings"
              >
                Choose a model in Settings
              </Link>
            )}
            {llm.status === "unsupported" && !showUnsupported && (
              <button
                type="button"
                className="underline underline-offset-2"
                data-cy="assistant-open-setup"
                onClick={() => setExplainOpen(true)}
              >
                Why can&apos;t I use the model?
              </button>
            )}
            {modelReady && (
              <button
                type="button"
                className="underline underline-offset-2"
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
        open={scanOpen}
        tipsSeen={scanTipsSeen}
        onTipsSeen={() => updatePrefs.mutate({ aiScanTipsSeen: true })}
        onCancel={() => setScanOpen(false)}
        onCapture={() => {
          setScanOpen(false);
          // Reading the photo arrives in the next step of the bill-scanner work.
          toast({ title: "Photo captured", description: "Reading the bill is not ready yet." });
        }}
      />
    </div>
  );
}
