// Tests the native (Tauri) engine against a stubbed Tauri bridge. No page is visited: the spec
// window plays the webview, and `invoke` plays the Rust commands in src-tauri/src/llm.rs.
import { LLM_MODELS } from "../../src/features/ai/constants";
import { NativeEngine } from "../../src/features/ai/engines/native-engine";
import { createEngine } from "../../src/features/ai/engines";
import { detectEngineSupport } from "../../src/features/ai/utils/engine-support";

type Cb = (message: unknown) => void;
interface Call {
  cmd: string;
  args: Record<string, unknown>;
}

const model = LLM_MODELS[0];

function installBridge(handlers: Record<string, (args: Record<string, unknown>, send: (m: unknown) => void) => unknown>) {
  const win = window as unknown as Record<string, unknown>;
  const callbacks = new Map<number, Cb>();
  const calls: Call[] = [];
  let nextId = 1;
  win.__TAURI_INTERNALS__ = {
    transformCallback(cb: Cb) {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    },
    unregisterCallback(id: number) {
      callbacks.delete(id);
    },
    async invoke(cmd: string, args: Record<string, unknown> = {}) {
      calls.push({ cmd, args });
      const handler = handlers[cmd];
      if (!handler) throw `unknown command ${cmd}`;
      // A Channel argument arrives as the Channel object; messages go back through its callback id.
      const channel = Object.values(args).find((v) => typeof v === "object" && v !== null && "cleanupCallback" in v) as
        | { id: number }
        | undefined;
      let index = 0;
      const send = (message: unknown) => {
        if (channel) callbacks.get(channel.id)?.({ index: index++, message });
      };
      return handler(args, send);
    },
  };
  return calls;
}

describe("Native engine (Tauri bridge stubbed)", () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it("sends the model's download details and reports progress", async () => {
    const calls = installBridge({
      llm_load: (_args, send) => {
        send({ progress: 0.4, text: "Downloading 200 of 491 MB" });
        send({ progress: 1, text: "Ready" });
      },
    });
    const seen: number[] = [];
    const engine = new NativeEngine();
    await engine.load(model.f32Id, (p) => seen.push(p.progress)); // either build of a model id resolves
    expect(seen).to.deep.equal([0.4, 1]);
    const spec = calls[0].args.spec as Record<string, unknown>;
    expect(spec.id).to.equal(model.id);
    expect(spec.url).to.equal(model.gguf.url);
    expect(spec.sha256).to.equal(model.gguf.sha256);
    expect(spec.sizeBytes).to.equal(model.gguf.sizeBytes);
    // Loading the same model again does nothing.
    await engine.load(model.id);
    expect(calls.filter((c) => c.cmd === "llm_load")).to.have.length(1);
  });

  it("refuses a model that has no native build", async () => {
    installBridge({});
    let message = "";
    await new NativeEngine().load("not-a-model").catch((e: Error) => (message = e.message));
    expect(message).to.contain("not available for the native engine");
  });

  it("streams tokens in order and reports the speed", async () => {
    const calls = installBridge({
      llm_load: () => undefined,
      llm_chat: async (_args, send) => {
        for (const t of ["Hello", " there", "!"]) {
          await new Promise((r) => setTimeout(r, 5));
          send({ kind: "token", text: t });
        }
        send({ kind: "stats", promptTokensPerSec: 120, generationTokensPerSec: 55 });
      },
    });
    const engine = new NativeEngine();
    await engine.load(model.id);
    let stats: { promptTokensPerSec: number; generationTokensPerSec: number } | null = null;
    let text = "";
    for await (const part of engine.chat([{ role: "user", content: "hi" }], { maxTokens: 32, onStats: (s) => (stats = s) })) {
      text += part;
    }
    expect(text).to.equal("Hello there!");
    expect(stats).to.deep.equal({ promptTokensPerSec: 120, generationTokensPerSec: 55 });
    const chat = calls.find((c) => c.cmd === "llm_chat")!;
    expect((chat.args.options as Record<string, unknown>).maxTokens).to.equal(32);
  });

  it("passes a grammar to llama.cpp when asked, and none otherwise", async () => {
    const calls = installBridge({ llm_load: () => undefined, llm_chat: () => undefined });
    const engine = new NativeEngine();
    await engine.load(model.id);
    for await (const part of engine.chat([{ role: "user", content: "a" }], { grammar: 'root ::= "x"' })) void part;
    for await (const part of engine.chat([{ role: "user", content: "b" }])) void part;
    const chats = calls.filter((c) => c.cmd === "llm_chat").map((c) => c.args.options as Record<string, unknown>);
    expect(chats[0].grammar).to.equal('root ::= "x"');
    expect(chats[1].grammar).to.equal(null);
  });

  it("surfaces a failure from the Rust side and refuses to chat before loading", async () => {
    installBridge({
      llm_load: () => undefined,
      llm_chat: () => Promise.reject("The model failed on the question: boom"),
    });
    const engine = new NativeEngine();
    let early = "";
    try {
      for await (const _ of engine.chat([{ role: "user", content: "hi" }])) void _;
    } catch (e) {
      early = (e as Error).message;
    }
    expect(early).to.contain("not loaded");
    await engine.load(model.id);
    let message = "";
    try {
      for await (const _ of engine.chat([{ role: "user", content: "hi" }])) void _;
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).to.equal("The model failed on the question: boom");
  });

  it("aborts and unloads through the matching commands", async () => {
    const calls = installBridge({ llm_load: () => undefined, llm_abort: () => undefined, llm_unload: () => undefined });
    const engine = new NativeEngine();
    await engine.load(model.id);
    engine.abort();
    await engine.unload();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.map((c) => c.cmd)).to.include.members(["llm_abort", "llm_unload"]);
    // After unloading, the same model loads again.
    await engine.load(model.id);
    expect(calls.filter((c) => c.cmd === "llm_load")).to.have.length(2);
  });

  it("is chosen inside the app when the native side answers, and not otherwise", async () => {
    installBridge({ llm_device_info: () => ({ backend: "cpu", cpuCores: 8, os: "macos", arch: "aarch64" }) });
    const support = await detectEngineSupport();
    expect(support).to.deep.equal({ supported: true, engine: "native" });
    expect(createEngine().kind).to.equal("native");

    // The native side is missing (for example iOS): fall back to the web engine's checks.
    installBridge({ llm_device_info: () => Promise.reject("not available") });
    await detectEngineSupport();
    expect(createEngine().kind).to.equal("webllm");
  });
});
