"use client";

import { useState } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_LLM_MODEL_ID, LLM_MODELS } from "@/features/ai/constants";
import { useLLM } from "@/features/ai/hooks/use-llm";

// Phase 1 stub: proves a local model loads and streams a reply. Replaced by the
// real assistant (domain switcher, grounded context, guardrails) in a later phase.
export default function AssistantPage() {
  const llm = useLLM();
  const [modelId, setModelId] = useState(DEFAULT_LLM_MODEL_ID);
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState("");

  const isLoading = llm.status === "loading";
  const isGenerating = llm.status === "generating";
  const isReady = llm.status === "ready" || isGenerating;

  const send = async () => {
    const text = prompt.trim();
    if (!text) return;
    setReply("");
    await llm.chat([{ role: "user", content: text }], (delta) => setReply((r) => r + delta));
  };

  return (
    <div className="h-full overflow-y-auto" data-cy="assistant-page">
      <PageHeader title="Assistant" description="Runs on your device. Nothing leaves it." />
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        {llm.status === "unsupported" && (
          <Card data-cy="assistant-unsupported">
            <CardContent className="p-4 text-sm">{llm.unsupportedReason}</CardContent>
          </Card>
        )}

        {llm.status !== "unsupported" && !isReady && (
          <Card data-cy="assistant-load-card">
            <CardContent className="space-y-3 p-4">
              <label className="text-sm font-medium" htmlFor="assistant-model">
                Model
              </label>
              <select
                id="assistant-model"
                data-cy="assistant-model-select"
                className="w-full rounded-md border bg-background p-2 text-sm"
                value={modelId}
                disabled={isLoading}
                onChange={(e) => setModelId(e.target.value)}
              >
                {LLM_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} · about {m.downloadMB} MB
                  </option>
                ))}
              </select>
              {isLoading && (
                <div className="space-y-1" data-cy="assistant-progress">
                  <Progress value={Math.round((llm.progress?.progress ?? 0) * 100)} />
                  <p className="text-xs text-muted-foreground">{llm.progress?.text}</p>
                </div>
              )}
              <Button data-cy="assistant-load" disabled={isLoading} onClick={() => void llm.load(modelId)}>
                {isLoading ? "Downloading…" : "Download and start"}
              </Button>
            </CardContent>
          </Card>
        )}

        {isReady && (
          <Card data-cy="assistant-chat-card">
            <CardContent className="space-y-3 p-4">
              <Textarea
                data-cy="assistant-input"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask something"
              />
              <div className="flex gap-2">
                <Button data-cy="assistant-send" disabled={isGenerating || !prompt.trim()} onClick={() => void send()}>
                  Send
                </Button>
                <Button data-cy="assistant-stop" variant="outline" disabled={!isGenerating} onClick={llm.abort}>
                  Stop
                </Button>
              </div>
              <p className="whitespace-pre-wrap text-sm" data-cy="assistant-reply">
                {reply}
              </p>
            </CardContent>
          </Card>
        )}

        {llm.error && (
          <p className="text-sm text-destructive" data-cy="assistant-error">
            {llm.error}
          </p>
        )}
      </div>
    </div>
  );
}
