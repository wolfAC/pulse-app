"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAddTransaction } from "@/features/finance/hooks/mutations";
import { usePerformance } from "@/features/performance/hooks/queries";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { toast } from "@/hooks/use-toast";
import { useAnalytics } from "@/hooks/useAnalytics";
import type { AnalyticsResult } from "@/lib/analytics/types";
import { usePrefs } from "@/lib/prefs/usePrefs";

import { DOMAIN_CONFIG, LLM_MODELS, parseDomain } from "../constants";
import { useSaveAINarrative, useUpsertAIMemory } from "../hooks/mutations";
import { useAIMemory, useAINarratives } from "../hooks/queries";
import { useAssistantChat } from "../hooks/use-assistant-chat";
import { useDeviceBenchmark } from "../hooks/use-device-benchmark";
import { useLLM } from "../hooks/use-llm";
import { useModelRecovery } from "../hooks/use-model-recovery";
import { useNarrativeGenerator } from "../hooks/use-narrative-generator";
import type { AIDomain } from "../types";
import type { AnalyticsInput } from "../utils/ai-context";
import type { TransactionDraft } from "../utils/transaction-draft";
import { pickRecommended, recommendModels } from "../utils/model-recommender";
import { ChatThread } from "./chat-thread";
import { ModelSetupCard } from "./model-setup-card";

const DOMAINS = Object.keys(DOMAIN_CONFIG) as AIDomain[];

/**
 * The assistant: a domain switcher, a chat thread and the on-device model setup.
 * The domain and a starting question live in the URL (`?domain=finance&q=...`), so dashboard
 * cards can deep-link here. Chat threads are transient UI state.
 */
export function AssistantScreen() {
  const router = useRouter();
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
  const device = useDeviceBenchmark();
  const activeContext = usePrefs((p) => p.activeContext).data;
  const addTransaction = useAddTransaction();
  const upsertMemory = useUpsertAIMemory();
  const { entries: memory } = useAIMemory(email ?? undefined);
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

  const chat = useAssistantChat({
    llm,
    analytics,
    currency,
    categoryRules,
    context: activeContext === "work" ? "work" : "personal",
    onSaveDraft: saveDraft,
  });

  const { narratives } = useAINarratives(email ?? undefined);
  const saveNarrative = useSaveAINarrative();
  useNarrativeGenerator({
    llm,
    analytics,
    email: email ?? undefined,
    narratives,
    blocked: chat.isBusy || !!chat.pending,
    save: (input) => saveNarrative.mutateAsync(input),
  });

  const [override, setOverride] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const recommendations = useMemo(
    () =>
      device.signals
        ? recommendModels(device.signals, device.benchmark, LLM_MODELS, { failedModelIds: recovery.failedModelIds })
        : [],
    [device.signals, device.benchmark, recovery.failedModelIds],
  );
  const selectedId = override ?? pickRecommended(recommendations)?.modelId ?? null;
  const canLoad = recommendations.some((r) => r.modelId === selectedId && r.label !== "unavailable");

  const messages = chat.messages(domain);
  const modelReady = llm.status === "ready" || llm.status === "generating";
  const showSetup = !modelReady && (chat.pending !== null || setupOpen) && llm.status !== "unsupported";
  const showUnsupported = llm.status === "unsupported" && setupOpen;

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
    <div className="flex h-full flex-col overflow-hidden px-4 pt-4 lg:px-6 lg:pt-6" data-cy="assistant-page">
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
              />
            )}

            {(showSetup || showUnsupported) && (
              <ModelSetupCard
                unsupportedReason={llm.status === "unsupported" ? llm.unsupportedReason : null}
                recommendations={recommendations}
                selectedId={selectedId}
                onSelect={setOverride}
                hasBenchmark={!!device.benchmark}
                isChecking={device.status === "running"}
                onCheckDevice={() => void device.run(LLM_MODELS)}
                checkError={device.error}
                isLoading={llm.status === "loading"}
                progress={llm.progress}
                canLoad={canLoad}
                onLoad={() => selectedId && void llm.load(selectedId)}
                loadError={llm.error}
                waitingQuestion={chat.pending?.question}
                onCancelWaiting={chat.cancelPending}
              />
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
            {!modelReady && llm.status !== "unsupported" && !showSetup && (
              <button
                type="button"
                className="underline underline-offset-2"
                data-cy="assistant-open-setup"
                onClick={() => setSetupOpen(true)}
              >
                Set up the on-device model
              </button>
            )}
            {llm.status === "unsupported" && !showUnsupported && (
              <button
                type="button"
                className="underline underline-offset-2"
                data-cy="assistant-open-setup"
                onClick={() => setSetupOpen(true)}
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
    </div>
  );
}
