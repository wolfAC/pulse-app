import { typedDb } from "../../src/db/dexie";
import { installFakeCamera, installFakeOcr, type FakeCameraMode, type FakeOcrOptions } from "./scan";
import { installFakeVoice, type FakeVoiceOptions } from "./voice";

/** Shared helpers for the on-device assistant specs. */

export const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";
/** Dev-only premium override read by usePremium (never active in production builds). */
export const E2E_PREMIUM_KEY = "pulse:e2e-premium";
/** Opens the Premium parts for this test. Only works on `next dev`. */
export const actAsPremium = () => cy.window().then((win) => win.localStorage.setItem(E2E_PREMIUM_KEY, "1"));

export const financeAnalytics = {
  currentMonth: {
    totalIncome: 85000,
    totalExpense: 62000,
    savingsRate: 27,
    topSpendingCategory: "Food",
    topSpendingAmount: 18000,
    budgetUtilization: 96,
    overspentCategories: ["Dining"],
    recurringSubscriptions: ["Netflix"],
    hiddenFees: [],
  },
  trend: { savingsRateDelta: 3, spendingDelta: -4000, incomeDelta: 0 },
  // Six months, oldest first; the last entry is the current month and mirrors `currentMonth`.
  monthly: [
    { month: "2026-07", income: 80000, expense: 50000, savingsRate: 38, topSpendingCategory: "Rent", topSpendingAmount: 20000 },
    { month: "2026-08", income: 80000, expense: 0, savingsRate: 100, topSpendingCategory: "", topSpendingAmount: 0 },
    { month: "2026-09", income: 82000, expense: 58000, savingsRate: 29, topSpendingCategory: "Food", topSpendingAmount: 16000 },
    { month: "2026-10", income: 0, expense: 0, savingsRate: 0, topSpendingCategory: "", topSpendingAmount: 0 },
    { month: "2026-11", income: 85000, expense: 66000, savingsRate: 22, topSpendingCategory: "Food", topSpendingAmount: 19000 },
    { month: "2026-12", income: 85000, expense: 62000, savingsRate: 27, topSpendingCategory: "Food", topSpendingAmount: 18000 },
  ],
  insights: ["Spending is 96% of budget."],
};

/** The user's real situation: nothing yet this month, but earlier months have transactions. */
export const financeAnalyticsEmptyCurrentMonth = {
  ...financeAnalytics,
  currentMonth: {
    totalIncome: 0,
    totalExpense: 0,
    savingsRate: 0,
    topSpendingCategory: "None",
    topSpendingAmount: 0,
    budgetUtilization: 0,
    overspentCategories: [],
    recurringSubscriptions: [],
    hiddenFees: [],
  },
  trend: { savingsRateDelta: -22, spendingDelta: -66000, incomeDelta: -85000 },
  monthly: [
    ...financeAnalytics.monthly.slice(0, 5),
    { month: "2026-12", income: 0, expense: 0, savingsRate: 0, topSpendingCategory: "", topSpendingAmount: 0 },
  ],
  insights: [],
};

export interface FakeEngineOptions {
  /** Makes load() throw this message. */
  loadError?: string;
  /** Replies per chat() call, in order; the last one repeats. Default: "Hello there". */
  replies?: string[];
  /**
   * Replies chosen by what the prompt says (the first rule whose pattern matches the system message wins),
   * before `replies` is consulted. Use it when background calls (dashboard summaries) would shift an ordered list.
   */
  replyWhen?: { system: RegExp; reply: string }[];
  /** Delay between streamed words. */
  tokenDelayMs?: number;
  /** How long load() takes (a download). Default 50 ms. */
  loadDelayMs?: number;
}

/**
 * Installs a fake LLMEngine on the window before the app loads. It reports 100 prompt tokens/s
 * and 20 generated tokens/s, records the loaded model id on `window.__loadedModel` and the
 * number of chat() calls on `window.__chatCalls`.
 */
export function installFakeEngine(win: Window, options: FakeEngineOptions = {}) {
  const w = win as unknown as Record<string, unknown>;
  w[TEST_ENGINE_KEY] = () => {
    let aborted = false;
    return {
      kind: "webllm",
      async load(id: string, onProgress?: (p: { progress: number; text: string }) => void) {
        onProgress?.({ progress: 0.5, text: "Fetching model" });
        await new Promise((r) => setTimeout(r, options.loadDelayMs ?? 50));
        if (options.loadError) throw new Error(options.loadError);
        w.__loadedModel = id;
      },
      async *chat(
        messages: unknown,
        chatOptions?: { onStats?: (s: { promptTokensPerSec: number; generationTokensPerSec: number }) => void },
      ) {
        aborted = false;
        w.__lastMessages = messages;
        const calls = ((w.__chatCalls as number | undefined) ?? 0) + 1;
        w.__chatCalls = calls;
        const replies = options.replies ?? ["Hello there"];
        const systemText = String((messages as { role: string; content: string }[]).find((m) => m.role === "system")?.content ?? "");
        const rule = options.replyWhen?.find((r) => r.system.test(systemText));
        const reply = rule ? rule.reply : replies[Math.min(calls - 1, replies.length - 1)];
        for (const part of reply.split(/(?= )/)) {
          await new Promise((r) => setTimeout(r, options.tokenDelayMs ?? 150));
          if (aborted) return;
          yield part;
        }
        chatOptions?.onStats?.({ promptTokensPerSec: 100, generationTokensPerSec: 20 });
      },
      abort() {
        aborted = true;
      },
      async unload() {
        w.__unloadCalls = ((w.__unloadCalls as number | undefined) ?? 0) + 1;
      },
    };
  };
}

/** Model the helpers choose by default, so tests start from "a model is chosen in Settings". */
export const DEFAULT_TEST_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";

interface VisitOptions {
  engine?: FakeEngineOptions | false;
  premium?: boolean;
  noGpu?: boolean;
  /** The model chosen in Settings; null means none has been chosen. */
  model?: string | null;
  /** Installs a fake camera in this mode (see support/scan.ts). Off by default. */
  camera?: FakeCameraMode;
  /** Replaces the text reader for bill photos with one that returns this text. Off by default (the real reader runs). */
  ocr?: FakeOcrOptions;
  /** Installs a fake speech engine, microphone and voice (see support/voice.ts). Off by default. */
  voice?: FakeVoiceOptions;
  /** Marks the voice model as already downloaded. */
  voiceModelReady?: boolean;
  /** Marks the chosen assistant model as already on the device (the dashboard only offers to write summaries then). */
  modelDownloaded?: boolean;
  /** Whether the bill-scanning tips count as already seen. Left as the app default when omitted. */
  scanTipsSeen?: boolean;
  /** Whether the tips for photographing a printed prescription count as already seen. */
  rxTipsSeen?: boolean;
}

/** Visits a page as a premium user with the fake engine and the chosen model saved in device prefs. */
function visitWithAssistant(path: string, options: VisitOptions) {
  const { engine = {}, premium = true, noGpu = false, model = DEFAULT_TEST_MODEL, camera, ocr, scanTipsSeen, rxTipsSeen, voice, voiceModelReady, modelDownloaded } = options;
  // Saved before the visit; the app is already loaded here (every spec logs in first).
  patchPrefs({
    aiModelId: model,
    ...(modelDownloaded ? { aiDownloadedModelId: model } : {}),
    ...(scanTipsSeen === undefined ? {} : { aiScanTipsSeen: scanTipsSeen }),
    ...(rxTipsSeen === undefined ? {} : { aiRxTipsSeen: rxTipsSeen }),
    ...(voiceModelReady ? { sttModelId: "whisper-tiny-en-q8", sttDownloadedIds: ["whisper-tiny-en-q8"] } : {}),
  });
  cy.visit(path, {
    onBeforeLoad(win) {
      if (premium) win.localStorage.setItem(E2E_PREMIUM_KEY, "1");
      if (engine !== false) installFakeEngine(win, engine);
      if (noGpu) Object.defineProperty(win.navigator, "gpu", { value: undefined, configurable: true });
      if (camera) installFakeCamera(win, camera);
      if (ocr) installFakeOcr(win, ocr);
      if (voice) installFakeVoice(win, voice);
    },
  });
}

/** Visits the assistant as a premium user. */
export function visitAssistant(query = "", options: VisitOptions = {}) {
  visitWithAssistant(`/assistant${query}`, options);
}

/** Visits the dashboard as a premium user with the fake engine and the chosen model saved in device prefs. */
export function visitDashboardWithAssistant(options: VisitOptions = {}) {
  visitWithAssistant("/", options);
}

/** Visits Settings → Assistant (the Voice tab when a voice engine is faked, else Model). No model is chosen unless the test says so. */
export function visitModelSettings(options: VisitOptions = {}) {
  visitWithAssistant(`/settings/assistant?tab=${options.voice ? "voice" : "model"}`, { model: null, ...options });
}

/** Saved prices, so the Premium check does not wait for Firestore when a test blocks it. */
export function seedPrices() {
  cy.wrap(null).then(() => typedDb.pricingCache.put({ id: "current", data: { plans: {}, updatedAt: Date.now() }, updatedAt: Date.now() }));
}

/** Drops the cached analytics so the next page load's own run is the one waitForAnalytics sees. */
export function clearAnalytics(email: string) {
  cy.wrap(null).then(() => typedDb.analyticsCache.where("userEmail").equals(email).delete());
}

/**
 * The app recomputes analytics on every load and overwrites the cache, all areas at once. Wait until this page has written
 * its own, so data seeded afterwards stays. An entry from before the page opened doesn't count: the page left a moment ago
 * can still write one after clearAnalytics.
 */
export function waitForAnalytics(email: string, attemptsLeft = 40): void {
  cy.window().then((win) => {
    const opened = win.performance.timeOrigin;
    cy.wrap(null).then(() => typedDb.analyticsCache.get(`fin_${email}`)).then((entry) => {
      if (entry && entry.createdAt >= opened) return;
      if (attemptsLeft <= 0) throw new Error("The app never wrote its analytics entry");
      cy.wait(500);
      waitForAnalytics(email, attemptsLeft - 1);
    });
  });
}

type MonthFigures = (typeof financeAnalytics.monthly)[number];

/** Transactions that add up to a month's figures: the top category first, the rest spread so none overtakes it. */
function entriesOf(m: MonthFigures, email: string) {
  const parts: [string, number][] = [];
  if (m.topSpendingAmount) parts.push([m.topSpendingCategory, m.topSpendingAmount]);
  let left = m.expense - m.topSpendingAmount;
  for (const category of ["Rent & Home", "Shopping", "Travel", "Health", "Other"]) {
    const amount = Math.min(left, m.topSpendingAmount - 1000);
    if (amount > 0) parts.push([category, amount]);
    left -= Math.max(0, amount);
  }
  const at = Date.parse(`${m.month}-01T06:00:00`);
  const entry = (id: string, type: "income" | "expense", category: string, amount: number) => ({
    id: `seed-${m.month}-${id}`, userEmail: email, type, amount, category, transactionDate: new Date(at).toISOString(),
    createdAt: at, updatedAt: at, deleted: false, sourceDevice: "web" as const, syncVersion: 1, syncStatus: "pending" as const,
  });
  return [
    ...(m.income ? [entry("income", "income", "Salary", m.income)] : []),
    ...parts.map(([category, amount], i) => entry(String(i), "expense", category, amount)),
  ];
}

/**
 * Writes the finance analytics the assistant reads (the `fin_<email>` analyticsCache entry).
 * Goes through Dexie so the app's data bridge sees the change and refreshes the screen.
 */
export function seedFinanceAnalytics(email: string, data: unknown = financeAnalytics) {
  cy.wrap(null).then(async () => {
    const now = Date.now();
    // The app works these figures out again from the saved entries when the assistant opens, so the entries must say the same.
    const months = (data as { monthly?: MonthFigures[] }).monthly ?? [];
    await typedDb.transactions.bulkPut(months.flatMap((m) => entriesOf(m, email)));
    await typedDb.analyticsCache.put({
      id: `fin_${email}`,
      period: "monthly",
      data,
      userEmail: email,
      windowStart: now - 30 * 24 * 60 * 60 * 1000,
      windowEnd: now,
      createdAt: now,
    });
  });
}

/** Same as seedFinanceAnalytics for another module (`hel` health, `per` performance, `hab` habits, `gol` goals). */
export function seedModuleAnalytics(email: string, prefix: "hel" | "per" | "hab" | "gol", data: unknown) {
  cy.wrap(null).then(async () => {
    const now = Date.now();
    await typedDb.analyticsCache.put({
      id: `${prefix}_${email}`,
      period: "monthly",
      data,
      userEmail: email,
      windowStart: now - 30 * 24 * 60 * 60 * 1000,
      windowEnd: now,
      createdAt: now,
    });
  });
}

/** Writes into the device prefs store (idb-keyval "pulse-prefs"), like the app does. */
export function patchPrefs(patch: Record<string, unknown>) {
  cy.window().then((win) => {
    return new Cypress.Promise<void>((resolve) => {
      const req = win.indexedDB.open("keyval-store");
      req.onupgradeneeded = () => req.result.createObjectStore("keyval");
      req.onsuccess = () => {
        const db = req.result;
        const store = db.transaction("keyval", "readwrite").objectStore("keyval");
        const get = store.get("pulse-prefs");
        get.onsuccess = () => {
          store.put({ ...(get.result || {}), ...patch }, "pulse-prefs");
          store.transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      };
      req.onerror = () => resolve();
    });
  });
}

export const assistantReplies = () => cy.get('[data-cy="chat-message"][data-cy-role="assistant"]');

/** Closes any open toast. A "saved" toast sits over the right side of the message box for a few seconds. */
export function dismissToasts() {
  cy.get("body").then(($body) => {
    $body.find("[toast-close]").each((_, el) => (el as HTMLElement).click());
  });
}

/** Types a message into the assistant and sends it, after clearing toasts out of the way. */
export function sayToAssistant(text: string) {
  dismissToasts();
  return cy.get('[data-cy="assistant-input"]').type(`${text}{enter}`);
}
