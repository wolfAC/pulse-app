import { typedDb } from "../../src/db/dexie";

/** Shared helpers for the on-device assistant specs. */

export const TEST_ENGINE_KEY = "__PULSE_AI_TEST_ENGINE__";
/** Dev-only premium override read by usePremium (never active in production builds). */
export const E2E_PREMIUM_KEY = "pulse:e2e-premium";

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
  insights: ["Spending is 96% of budget."],
};

export interface FakeEngineOptions {
  /** Makes load() throw this message. */
  loadError?: string;
  /** Replies per chat() call, in order; the last one repeats. Default: "Hello there". */
  replies?: string[];
  /** Delay between streamed words. */
  tokenDelayMs?: number;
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
        await new Promise((r) => setTimeout(r, 50));
        if (options.loadError) throw new Error(options.loadError);
        w.__loadedModel = id;
      },
      async *chat(
        _messages: unknown,
        chatOptions?: { onStats?: (s: { promptTokensPerSec: number; generationTokensPerSec: number }) => void },
      ) {
        aborted = false;
        const calls = ((w.__chatCalls as number | undefined) ?? 0) + 1;
        w.__chatCalls = calls;
        const replies = options.replies ?? ["Hello there"];
        const reply = replies[Math.min(calls - 1, replies.length - 1)];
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

/** Visits the assistant as a premium user. */
export function visitAssistant(
  query = "",
  options: { engine?: FakeEngineOptions | false; premium?: boolean; noGpu?: boolean } = {},
) {
  const { engine = {}, premium = true, noGpu = false } = options;
  cy.visit(`/assistant${query}`, {
    onBeforeLoad(win) {
      if (premium) win.localStorage.setItem(E2E_PREMIUM_KEY, "1");
      if (engine !== false) installFakeEngine(win, engine);
      if (noGpu) Object.defineProperty(win.navigator, "gpu", { value: undefined, configurable: true });
    },
  });
}

/** Drops the cached analytics so the next page load's own run is the one waitForAnalytics sees. */
export function clearAnalytics(email: string) {
  cy.wrap(null).then(() => typedDb.analyticsCache.where("userEmail").equals(email).delete());
}

/**
 * The app recomputes analytics on every load and overwrites the cache. Wait until it has written
 * the finance entry, so data seeded afterwards is not overwritten by that run.
 */
export function waitForAnalytics(email: string, attemptsLeft = 40): void {
  cy.wrap(null).then(() => typedDb.analyticsCache.get(`fin_${email}`)).then((entry) => {
    if (entry) return;
    if (attemptsLeft <= 0) throw new Error("The app never wrote its analytics entry");
    cy.wait(500);
    waitForAnalytics(email, attemptsLeft - 1);
  });
}

/**
 * Writes the finance analytics the assistant reads (the `fin_<email>` analyticsCache entry).
 * Goes through Dexie so the app's data bridge sees the change and refreshes the screen.
 */
export function seedFinanceAnalytics(email: string, data: unknown = financeAnalytics) {
  cy.wrap(null).then(async () => {
    const now = Date.now();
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

/** Same as seedFinanceAnalytics for another module (`hel` health, `per` performance). */
export function seedModuleAnalytics(email: string, prefix: "hel" | "per", data: unknown) {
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
