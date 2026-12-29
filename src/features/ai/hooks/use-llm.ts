"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { createEngine, hasTestEngine } from "../engines";
import type {
  EngineSupport,
  LLMChatOptions,
  LLMEngine,
  LLMLoadProgress,
  LLMMessage,
  LLMStatus,
} from "../types";
import { detectEngineSupport } from "../utils/engine-support";
import { errorMessage } from "../utils/error-message";

export type LoadResult = { ok: true } | { ok: false; message: string };

export interface UseLLMResult {
  status: LLMStatus;
  /** Why the assistant cannot run here, when status is "unsupported". */
  unsupportedReason: string | null;
  /** Model download/initialisation progress while status is "loading". */
  progress: LLMLoadProgress | null;
  error: string | null;
  loadedModelId: string | null;
  /** Resolves with the outcome; failures are also reported through `status` and `error`. */
  load: (modelId: string) => Promise<LoadResult>;
  /** Streams a reply; `onDelta` receives each text chunk. Resolves with the full text. */
  chat: (
    messages: LLMMessage[],
    onDelta: (delta: string) => void,
    options?: LLMChatOptions,
  ) => Promise<string>;
  /**
   * Like `chat`, for work the person did not ask for (dashboard summaries). It leaves `status`
   * alone so the page stays usable, and a foreground `chat` stops it first. Resolves with the text,
   * or null when it was cut short or failed.
   */
  chatInBackground: (
    messages: LLMMessage[],
    onDelta: (delta: string) => void,
    options?: LLMChatOptions,
  ) => Promise<string | null>;
  abort: () => void;
  /** True if the last (or current) generation was stopped by the user. */
  wasAborted: () => boolean;
  unload: () => Promise<void>;
}

export interface UseLLMOptions {
  /** Awaited before loading starts (used to record a crash-recovery marker). */
  onLoadStart?: (modelId: string) => void | Promise<void>;
  onLoadSuccess?: (modelId: string) => void | Promise<void>;
  onLoadError?: (modelId: string, error: unknown) => void | Promise<void>;
}

/**
 * Local-model hook: capability check, model load with progress, streamed chat, abort and unload.
 * Engine state is transient UI state, so it stays in local `useState` (not a store).
 * The model is released when the component unmounts. For the chat that is the session, not the screen.
 */
export function useLLM(options: UseLLMOptions = {}): UseLLMResult {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const engineRef = useRef<LLMEngine | null>(null);
  const abortedRef = useRef(false);
  const backgroundRef = useRef<{ promise: Promise<unknown>; job: { cut: boolean } } | null>(null);
  const [status, setStatus] = useState<LLMStatus>("idle");
  const [unsupportedReason, setUnsupportedReason] = useState<string | null>(null);
  const [progress, setProgress] = useState<LLMLoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedModelId, setLoadedModelId] = useState<string | null>(null);

  const getEngine = useCallback((): LLMEngine => {
    if (!engineRef.current) engineRef.current = createEngine();
    return engineRef.current;
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (hasTestEngine()) return;
    void detectEngineSupport().then((support: EngineSupport) => {
      if (cancelled || support.supported) return;
      setUnsupportedReason(support.reason);
      setStatus("unsupported");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      const engine = engineRef.current;
      engineRef.current = null;
      if (engine) {
        engine.abort();
        void engine.unload().catch(() => undefined);
      }
    };
  }, []);

  const load = useCallback(
    async (modelId: string) => {
      setError(null);
      setProgress({ progress: 0, text: "Starting" });
      setStatus("loading");
      try {
        await optionsRef.current.onLoadStart?.(modelId);
        await getEngine().load(modelId, setProgress);
        setLoadedModelId(modelId);
        setStatus("ready");
        await optionsRef.current.onLoadSuccess?.(modelId);
        return { ok: true } as const;
      } catch (e) {
        // Record the failure before reporting it, so a quick reload cannot lose it.
        await Promise.resolve(optionsRef.current.onLoadError?.(modelId, e)).catch(() => undefined);
        const message = errorMessage(e, "The model could not be loaded.");
        setError(message);
        setStatus("error");
        return { ok: false, message } as const;
      } finally {
        setProgress(null);
      }
    },
    [getEngine],
  );

  const chat = useCallback(
    async (messages: LLMMessage[], onDelta: (delta: string) => void, options?: LLMChatOptions) => {
      // A person's question outranks background work: stop it and wait for the engine to be free.
      const background = backgroundRef.current;
      if (background) {
        background.job.cut = true;
        engineRef.current?.abort();
        await background.promise;
      }
      abortedRef.current = false;
      setError(null);
      setStatus("generating");
      let text = "";
      try {
        for await (const delta of getEngine().chat(messages, options)) {
          if (abortedRef.current) break;
          text += delta;
          onDelta(delta);
        }
        return text;
      } catch (e) {
        setError(errorMessage(e, "The assistant could not answer."));
        setStatus("error");
        return text;
      } finally {
        setStatus((current) => (current === "error" ? current : "ready"));
      }
    },
    [getEngine],
  );

  const chatInBackground = useCallback(
    async (messages: LLMMessage[], onDelta: (delta: string) => void, options?: LLMChatOptions) => {
      if (backgroundRef.current) return null;
      const job = { cut: false };
      let text = "";
      let failed = false;
      const promise = (async () => {
        try {
          for await (const delta of getEngine().chat(messages, options)) {
            if (job.cut) break;
            text += delta;
            onDelta(delta);
          }
        } catch {
          failed = true;
        }
      })();
      backgroundRef.current = { promise, job };
      await promise;
      if (backgroundRef.current?.job === job) backgroundRef.current = null;
      return job.cut || failed ? null : text;
    },
    [getEngine],
  );

  const abort = useCallback(() => {
    abortedRef.current = true;
    engineRef.current?.abort();
  }, []);

  const unload = useCallback(async () => {
    const engine = engineRef.current;
    engineRef.current = null;
    setLoadedModelId(null);
    setStatus("idle");
    if (engine) await engine.unload();
  }, []);

  const wasAborted = useCallback(() => abortedRef.current, []);

  return {
    status,
    unsupportedReason,
    progress,
    error,
    loadedModelId,
    load,
    chat,
    chatInBackground,
    abort,
    wasAborted,
    unload,
  };
}
