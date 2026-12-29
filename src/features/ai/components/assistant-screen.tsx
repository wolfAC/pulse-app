"use client";

import { ArrowUp, Camera, Cpu, History, Square } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { afterPops, usePop, usePopOpen } from "@/hooks/use-pop";
import { PlateScreen } from "@/components/layout/plate-screen";
import { PageTitle } from "@/features/settings/components/page-title";
import { Note } from "@/components/ui/plate-parts";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useUpdatePrefs } from "@/lib/prefs/useUpdatePrefs";

import { DOMAIN_CONFIG, parseDomain } from "../constants";
import { useVoiceInput } from "../hooks/use-voice-input";
import { useVoiceOutput } from "../hooks/use-voice-output";
import { useRunningSession } from "../session/session-store";
import type { AssistantSession } from "../session/use-assistant-session";
import type { AIDomain } from "../types";
import { AssistantLoading } from "./assistant-locked";
import { BillScanner, type ScannerKind } from "./bill-scanner";
import { ChatHistoryScreen } from "./chat-history-screen";
import { ChatThread } from "./chat-thread";
import { SpeakToggle, VoiceButton, VoiceStatusLine } from "./voice-button";
import { ModelStatusCard } from "./model-status-card";
import { SuggestionChips } from "./suggestion-chips";

const TOPICS = (Object.keys(DOMAIN_CONFIG) as AIDomain[]).map((d) => ({ value: d, label: DOMAIN_CONFIG[d].label, dataCy: `assistant-tab-${d}` }));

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
const never = () => () => {};

export function AssistantScreen() {
  const session = useRunningSession();
  return session ? <AssistantView session={session} /> : <AssistantLoading />;
}

/** What is on screen. The conversation itself lives in the session, so leaving this interrupts nothing. */
/** Not the router: it fetches the page again, and when that fails it restarts the whole app, with the running answer. */
const showDomain = (domain: AIDomain) => window.history.replaceState(null, "", `/assistant?domain=${domain}`);

function AssistantView({ session }: { session: AssistantSession }) {
  // The header's slot exists once React has taken over the server's HTML.
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const domain = parseDomain(searchParams.get("domain"));
  const config = DOMAIN_CONFIG[domain];

  const { analytics, since, llm, chat, modelId, modelLabel, chats, activeIds, openChat, newChat, removeChat, removeAllChats, setView } = session;
  // While this topic is on screen its answers need no notification.
  useEffect(() => {
    setView(domain);
    return () => setView(null);
  }, [domain, setView]);
  const scanTipsSeen = usePrefs((p) => p.aiScanTipsSeen).data ?? false;
  const rxTipsSeen = usePrefs((p) => p.aiRxTipsSeen).data ?? false;
  const updatePrefs = useUpdatePrefs();
  // The camera opens for a bill (Finance) or a printed prescription (Health).
  const [scanKind, setScanKind] = usePop<ScannerKind>("scan", { tapOnly: true });
  const [explainOpen, setExplainOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const [historyOpen, setHistoryOpen] = usePopOpen("chats");
  const messages = chat.messages(domain);

  const showChat = (record: (typeof chats)[number]) => {
    openChat(record);
    setHistoryOpen(false);
    if (record.domain !== domain) afterPops(() => showDomain(record.domain as AIDomain));
  };
  const startNewChat = () => {
    speech.stop();
    newChat(domain);
    setHistoryOpen(false);
  };

  // A tapped notification names its chat. It is usually still open; after a restart it comes from the saved ones.
  const chatFromUrl = searchParams.get("chat");
  useEffect(() => {
    if (!chatFromUrl) return;
    const saved = chats.find((c) => c.id === chatFromUrl);
    if (activeIds[domain] !== chatFromUrl) {
      if (!saved) return;
      openChat(saved);
    }
    showDomain(domain);
  }, [chatFromUrl, chats, activeIds, domain, openChat]);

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


  // A deep link (?q=...) asks its question once, then the param is dropped so a refresh doesn't repeat it.
  const askedFromUrl = useRef(false);
  const urlQuestion = searchParams.get("q");
  useEffect(() => {
    if (askedFromUrl.current || !urlQuestion || !analytics) return;
    askedFromUrl.current = true;
    void chat.ask(domain, urlQuestion);
    showDomain(domain);
  }, [urlQuestion, analytics, chat, domain]);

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

  return (
    <>
      <PlateScreen
        single
        fill
        tabs={TOPICS}
        value={domain}
        onValueChange={showDomain}
        add={{ label: "New chat", onClick: startNewChat, disabled: chat.isBusy || messages.length === 0, dataCy: "assistant" }}
      >
        <PageTitle sub="Your data stays on this device" />
        {hydrated &&
          createPortal(
            <>
              {voice.status !== "unavailable" && speech.canSpeak && (
                <SpeakToggle on={speakReplies} speaking={speech.speaking} onToggle={() => updatePrefs.mutate({ aiSpeakReplies: !speakReplies })} />
              )}
              <Button variant="ghost" size="icon" aria-label="Chat history" data-cy="assistant-history" onClick={() => setHistoryOpen(true)}>
                <History className="size-6" aria-hidden="true" />
              </Button>
            </>,
            document.getElementById("plate-actions") ?? document.body,
          )}

        <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col" data-cy="assistant-page">
          <div
            ref={bodyRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
            }}
            className="no-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pb-3 *:shrink-0"
            data-cy="assistant-body"
          >
            {!config.enabled ? (
              <Note title={`${config.label} questions are coming next.`} data-cy="assistant-coming-next">
                {config.description}. Finance is ready to try now.
              </Note>
            ) : (
              <>
                {messages.length === 0 ? (
                  !modelId && llm.status !== "unsupported" ? (
                    // No model chosen yet: only the model prompt. Suggestions come after.
                    <div data-cy="assistant-empty">
                      <div data-cy="assistant-model-fallback">
                        <Note
                          title="Choose a model to start"
                          action={
                            <Button icon={<Cpu />} data-cy="assistant-choose-model" onClick={() => router.push("/settings/assistant?tab=model")}>
                              Choose a model
                            </Button>
                          }
                        >
                          Pick the model that answers on your device. It downloads once.
                        </Note>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto flex flex-col gap-4" data-cy="assistant-empty">
                      <div>
                        <h2 className="text-[1.4375rem] leading-tight font-bold tracking-[-0.035em]">Ask about your {config.label.toLowerCase()}</h2>
                        <p className="mt-1 text-muted-foreground">{config.description}</p>
                      </div>
                      <SuggestionChips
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
                  dataSince={since[domain]}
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
            <div className="shrink-0 space-y-2 pt-2">
              {voice.status !== "unavailable" && (
                <VoiceStatusLine status={voice.status} model={voice.model} error={voice.error} progress={voice.progress} onDownload={() => void voice.downloadModel()} onNotNow={voice.cancel} />
              )}
              <div className="flex items-end bg-tint transition-colors focus-within:bg-(--tint-focus)">
                {(domain === "finance" || domain === "health") && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-13 shrink-0"
                    aria-label={domain === "health" ? "Scan a prescription" : "Scan a bill"}
                    data-cy="assistant-scan"
                    data-cy-kind={domain === "health" ? "prescription" : "bill"}
                    disabled={chat.isBusy}
                    onClick={() => setScanKind(domain === "health" ? "prescription" : "bill")}
                  >
                    <Camera className="size-5" aria-hidden="true" />
                  </Button>
                )}
                {/* Lines of 1.5rem with the space outside: however far it is scrolled, the last line is level with the buttons. */}
                <Textarea
                  data-cy="assistant-input"
                  aria-label="Ask a question"
                  value={draft}
                  rows={1}
                  className="my-3.5 max-h-30 min-h-6 min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-3.5 py-0 text-base/6 shadow-none field-sizing-content focus-visible:bg-transparent focus-visible:ring-0 md:text-base dark:bg-transparent"
                  placeholder="Ask about your data"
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
                  <Button size="icon" variant="outline" className="size-13 shrink-0" data-cy="assistant-stop" onClick={llm.abort}>
                    <Square className="size-4" aria-hidden="true" />
                    <span className="sr-only">Stop</span>
                  </Button>
                ) : (
                  <Button size="icon" className="size-13 shrink-0" data-cy="assistant-send" disabled={!draft.trim() || chat.isBusy} onClick={() => submit(draft)}>
                    <ArrowUp className="size-5" aria-hidden="true" />
                    <span className="sr-only">Send</span>
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.8125rem] text-muted-foreground">
                <span data-cy="assistant-disclaimer">AI can make mistakes. Not financial or medical advice.</span>
                {llm.status === "unsupported" && !showUnsupported && (
                  <button type="button" className="min-h-8 underline underline-offset-2" data-cy="assistant-open-setup" onClick={() => setExplainOpen(true)}>
                    Why can&apos;t I use the model?
                  </button>
                )}
                {modelReady && (
                  <button type="button" className="min-h-8 underline underline-offset-2" data-cy="assistant-unload" disabled={llm.status === "generating"} onClick={() => void llm.unload()}>
                    Free up memory
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </PlateScreen>

      {/* Beside the page, not in it: a swipe on them would change the topic. */}
      {historyOpen && (
        <ChatHistoryScreen
          onBack={() => setHistoryOpen(false)}
          chats={chats}
          activeId={activeIds[domain] ?? null}
          busy={chat.isBusy}
          onOpen={showChat}
          onNew={startNewChat}
          onDelete={(id) => void removeChat(id)}
          onClearAll={() => void removeAllChats()}
        />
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
    </>
  );
}
