# AI Assistant Feature

## Overview

An on-device assistant for **Finance, Health and Performance** questions, connected to the dashboard. Everything runs locally; there is no cloud tier. It sits behind `PREMIUM_FEATURES.ADVANCED_ANALYTICS`.

Design rule: **code does the maths, the model does the wording, the router decides whether the model answers at all.**

## Where things live

`src/features/ai/` (page: `app/(app)/assistant/page.tsx`, one page with a topic switcher; deep links use `?domain=&q=`).

| Area | Files |
|------|-------|
| Engines | `engines/index.ts` (`createEngine`, test seam), `webllm-engine.ts` (WebGPU, in `workers/llm.worker.ts`), `native-engine.ts` (llama.cpp via Tauri) |
| Hook | `hooks/use-llm.ts` (support check, load with progress, streamed chat, abort, unload on unmount) |
| Pipeline | `utils/intent-router.ts` → `answer-planner.ts` → `shortcuts.ts` → model; `utils/number-verifier.ts`; `utils/prompts.ts` |
| Facts | `utils/ai-context.ts` (token-budgeted slices of `AnalyticsResult`, cross-topic builder) |
| Add by chat | `utils/transaction-draft.ts`, `components/transaction-draft-card.tsx` |
| Model choice | Settings > "Assistant model": `components/assistant-model-section.tsx` (container), `model-setup-card.tsx`, `model-picker.tsx`, `utils/device-capabilities.ts`, `utils/model-recommender.ts`, `hooks/use-device-benchmark.ts`, `use-model-recovery.ts`. The choice is the device pref `aiModelId`. |
| Page status | `components/model-status-card.tsx` (loading, error with retry, unsupported) |
| Memory | `src/repositories/aiMemoryRepo.ts`, `hooks/queries.ts` + `mutations.ts` (Dexie `aiMemory`, synced by Drive sync) |
| Rules | `utils/rules.ts` (kinds, limits, `checkRule`), `rules-markdown.ts` (view, export, import), `rules-apply.ts` (`buildRuleSet`, `expandAliases`, `buildRulesBlock`), `rule-learning.ts` (learn from chat), `components/rule-card.tsx`, `assistant-memory-section.tsx` (Settings) |
| Dashboard | `src/repositories/aiInsightsRepo.ts`, `hooks/use-narrative-generator.ts`, `components/ask-ai-link.tsx` |

## Two engines, one interface (`LLMEngine`)

- **Web:** WebLLM (`@mlc-ai/web-llm`), needs WebGPU. Model ids are WebLLM ids (`LLM_MODELS[].id` / `f32Id`).
- **Tauri:** native llama.cpp (`src-tauri/src/llm.rs`, commands `llm_device_info/load/chat/abort/unload/delete_models`). Uses `LLM_MODELS[].gguf` (URL, size, SHA-256). `detectEngineSupport` picks native when `llm_device_info` answers, else WebLLM. iOS has a stub and falls back.
- Tests inject a fake through `window.__PULSE_AI_TEST_ENGINE__` (`hasTestEngine()`).
- GPU offload in the native engine is **off**. On the Intel dev Mac (discrete Radeon Pro 560X, no unified memory or simdgroup matmul) Metal gave ~4 tokens/s vs ~59 on CPU; Apple Silicon is untested. `PULSE_LLM_GPU_LAYERS=999` turns it on.

## Answer pipeline (guardrails)

0. **Small talk** (`utils/smalltalk.ts`): greetings, thanks and "what can you do?" are answered in code, before data or model are considered (source `help`).
1. **Intent router**: advice, medical, live-price and off-topic questions get a canned refusal; the model is never asked.
2. **Add transaction** (finance only): plain code extracts amount, type, date, merchant. Category order: remembered merchant rule, keywords, model suggestion (only if a model is already loaded and the answer exactly matches an allowed category), then the user picks. Nothing is written until the user confirms; `confirm` stays disabled without a category. The screen saves through `useAddTransaction` and owns the toasts.
3. **No data**: says so instead of asking the model.
4. **Shortcuts**: common questions answered from the numbers without a model. Questions starting with "why" always go to the model.
5. **Model**: if no model is chosen in Settings the reply is "No model is selected yet" with a link to Settings (source `no_model`); if one is chosen the assistant page loads it on demand. Facts go in the prompt, then `verifyNumbers`; one retry; if still unverifiable, a plain-facts fallback is shown.
- Money facts start with `Currency: INR (₹)…` (from the Settings currency, `withCurrency`) and the prompt tells the model to write amounts with it. Finance facts include six months of totals (`monthly`); shortcuts pick the month the question names (this month, last month, a named month) and send other spans to the model.
- Dashboard summaries run through `llm.chatInBackground`: they never change the UI status, and a person's question stops them first.
- Cross-topic questions combine labelled facts and the prompt says "co-movement, never causation".
- Health: describe the user's logs only, never what a reading means.

## Memory

`aiMemory` (Dexie v9) holds preferences and `category_rule` entries (merchant to category). It syncs through Drive sync (last write wins on `updatedAt`) and is editable under Settings. Device prefs (chosen model, consent) are idb-keval and not synced.

## Assistant rules (taught by the user)

Stored as `aiMemory` rows with kinds `alias`, `default`, `style`, `fact` (plus the older `category_rule`, `preference`, `note`). Every write goes through `checkRule` (in `aiMemoryRepo.upsert`, import and `buildRuleSet`, so rows synced from another device are re-checked): one line, short, fixed vocabularies for defaults and style, nothing that looks like a card number, password or link, nothing aimed at the assistant, at most 40 rules.

- **Applied in code:** aliases expand in the question sent to the model (the thread still shows the user's words) and pick draft categories (order: remembered merchant, taught name, keywords; a taught "food" matches "Food & Dining" when only one category starts with it). `default period=last_month` changes unnamed-period shortcut answers; `default context` applies only when the work/personal switch is on "all". Refusal guardrails check both the typed and the expanded text.
- **Applied in the prompt:** `style` and `fact` rules form a USER RULES block (about 200 tokens) between the assistant's rules and FACTS. Numbers inside rules are not accepted by the number check.
- **Learned from chat:** `looksLikeTeaching` (user-typed text only, never scan text, checked before "add a transaction") → `proposeRuleFromText` reads the simple phrasings in code → otherwise, if a model is loaded, `buildRuleProposalMessages` (JSON, six worked examples) and `parseRuleProposalReply` (a name that doesn't point at a category becomes a fact; a multi-word category in the name slot is swapped). The result is always a `RuleCard` (Save / Edit / Dismiss, "This replaces: …"); the screen writes and toasts. Nothing is stored before Save.
- **Measured on Qwen2.5 0.5B Q4 (Mac CPU, temperature 0):** without examples 5/22 phrasings were read correctly (it called everything a "style"); with the examples and the code clean-up 21/22 on the phrasings used while tuning and 14/16 on 16 new ones. The misses are "not a rule" messages that become a card the user can dismiss. 1.5B and 3B were not measured. To repeat: write the prompts to JSONL, then `PULSE_EVAL_MODEL=<gguf> PULSE_EVAL_IN=<in> PULSE_EVAL_OUT=<out> cargo test llm::tests::run_prompt_file -- --ignored` in `src-tauri`, and score the replies with the same functions.

## Calculation engine (`src/features/ai/calc/`)

The model never does arithmetic and never writes code. It writes one line of JSON (a *spec*); code validates it, runs it on the user's transactions and writes the answer from a template.

- **Pieces:** `spec.ts` (zod; ops sum/avg/count/min/max/share/change/top/whatif/calc/unsupported), `period.ts` (relative periods from today, Monday weeks), `expression.ts` (safe parser for `calc`, no `eval`), `execute.ts` (`runCalc`: answer, "Understood as" caption, steps; typed failures), `rows.ts` + `useCalcRows` (24 months of slim rows; the model never sees them), `grammar.ts` (GBNF for llama.cpp, one rule per op; flat JSON Schema for WebLLM), `interpret.ts` (prompt: today, the user's categories, ten worked examples; strict parse; `vetSpec`), `arithmetic.ts` (`extractArithmetic`: "what is 18% of 4500" answered with no model).
- **Planner/chat:** `planAnswer` returns `{ kind: "calc" }` only when the screen passes `calc`. Plain arithmetic is answered in code before the data checks. Finance questions with calculation words (not "why"/"explain") try the interpreter first and keep the ordinary model plan as the fallback; a question waiting for the model to load tries the calculation first. Any bad spec, unknown category/merchant or "unsupported" falls back to the old path, so nothing gets worse. Replies have `source: "calc"`, an "Understood as: …" caption and "Show calculation".
- **`vetSpec`:** a category or merchant the question never mentions, or a model-written `calc` using numbers that are not in the question, is rejected (old path) rather than answered.
- **Who may use it:** `CALC_MIN_PARAMS_B = 3`. Smaller models get plain arithmetic only.
- **Measured (Mac CPU, temperature 0, grammar on, 60 questions in `cypress/fixtures/calc-eval.json`, strict exact-spec match):**

  | Model | Exact | Turned away (safe) | Wrong but confident | Time per question |
  |---|---|---|---|---|
  | Qwen2.5 0.5B | 25/60 (42%) | 15 | 20 (33%) | about 5 s |
  | Qwen2.5 1.5B | 37/60 (62%) | 12 | 11 (18%) | about 8 s |
  | Qwen2.5 3B | 46/60 (77%) | 5 | 9 (15%) | about 15 s |

  None reached the 85% bar for being on by default, which is why only 3B is allowed. The per-op grammar did not change accuracy (the flat grammar gave 25/37/47): the misses are in choosing the operation and period ("which category did I spend the most on" read as `max` instead of `top`, a month named in the question ignored), not in the shape. Wrong readings are visible in the caption, not hidden. Times include a prompt of about 1.6k tokens.
- **To repeat:** `CALC_EVAL_PROMPTS=<out.jsonl> CALC_EVAL_GRAMMAR=<out.gbnf>` on `cypress/e2e/calc-eval.cy.ts` writes the prompts; run `PULSE_EVAL_MODEL=<gguf> PULSE_EVAL_IN=<jsonl> PULSE_EVAL_OUT=<out> PULSE_EVAL_GRAMMAR=<gbnf> cargo test --lib llm::tests::run_prompt_file -- --ignored --nocapture` in `src-tauri`; then `CALC_EVAL_REPLIES=<out> CALC_EVAL_REPORT=<txt>` scores it.
- **Gotcha:** `LlamaSampler::sample()` already accepts the token; calling `accept` again aborts llama.cpp when a grammar is active (it did, until fixed).

## Bill scanner (Finance tab, camera button)

Photograph a bill, check the draft, confirm. Everything is on the device; the photo is held in memory only and never stored or synced. Nothing is saved until the person confirms.

- **Capture:** `bill-scanner.tsx` (presentational: tips once, live hints, auto-capture, review, gallery and system-camera fallbacks) over `use-camera.ts` and `frame-quality.ts` (brightness, sharpness, glare, motion, how much of the frame is the bill). Needs the `CAMERA` permission in the Android manifest.
- **Reading:** `utils/ocr.ts` (`readBillText`): the photo is shrunk to 1600 px on the long edge, turned to high-contrast gray, and read by Tesseract.js in its own Web Worker. The worker script, WebAssembly core (`tesseract-core-{,simd-,relaxedsimd-}lstm.wasm.js`, chosen by the browser's features) and English data (`eng.traineddata.gz`, tessdata_fast) are served from `public/ocr` (about 13 MB), so there is no CDN and no CSP change. The engine is imported only when a bill is scanned. `next.config.ts` limits the service worker's precache to the other `public` folders, so `public/ocr` is not downloaded for everyone at install.
- **Parsing:** `bill-parser.ts` is plain code: ranked amount and date candidates (total keywords, not subtotals, change or tax), merchant, refund detection, `billToDraft`, and `findDuplicate` (same amount within a day and a compatible merchant). No model, so a number that is not on the bill cannot appear.
- **Chat:** `useAssistantChat.scanBill` posts "Scanned a bill", shows progress with Stop, then a draft card with other amounts and dates as chips, "Check the total" when no amount was clearly the total, a possible duplicate, and, when no total is found, why the photo may be at fault (from the capture's measurements). Saving uses the normal draft path and its toasts.
- **Testing:** `window.__PULSE_OCR_TEST_READER__` (see `cypress/support/scan.ts`, `visitAssistant({ ocr })`) stands in for the reader; `bill-scan.cy.ts` also runs the real engine on a bill drawn on a canvas. The first fake camera of a spec run is slow to produce frames, so that spec opens one first (with retries) as a warm-up.
- **Not yet verified:** a real camera and real bills on the phone and the Mac app (accuracy, speed, memory); Android WebView with the engine; iOS and Windows/Linux. Reading speed and accuracy on a phone decide whether a native recognizer is needed. Only English text is read.

## Dashboard connection

- Insights cards show an AI summary above the rule-based bullets when one exists, otherwise they look as before.
- Summaries are stored in `aiInsightsCache` with `insightType: "ai_narrative"` and are written **only by the assistant page** when a model is already loaded (one topic at a time, once per topic per local day, never while a question is pending). The dashboard never loads a model. The analytics worker keeps those rows when it refreshes insights.
- `AskAiLink` (premium users only) deep links from the Savings, Productivity, Health and Spending cards, and a header link.

## Testing

Cypress specs in `cypress/e2e/assistant-*.cy.ts`; `assistant-native` stubs the Tauri bridge. Helpers: `cypress/support/assistant.ts` (`visitAssistant`, fake engine, `seedModuleAnalytics`). Premium in tests: `localStorage["pulse:e2e-premium"]="1"` (non-production only). Files imported by specs must use relative imports (the Cypress bundler does not resolve `@/`). Seed data through `typedDb` so the Dexie bridge fires. Real-model check: `cargo test --release llm::tests::real_model -- --ignored --nocapture` in `src-tauri`.

## Known limits

- Rules: a number inside a fact is not trusted by the number check (a quoted figure triggers the retry and then the plain-facts fallback); dashboard summaries ignore style rules; no "learned from chat" marker (would need a field on the synced rows); only the 0.5B model has been measured for reading rules.

- Calculations: not run on a real WebLLM engine (`response_format` is wired only), on Android, or on a phone; 3B is slow on CPU (about 15 s per question); a spec reading is wrong 15% of the time even on 3B. Health and follow-ups ("and last month?") are not covered.
- No real device has been benchmarked: `RECOMMEND` thresholds and `speedFactor` are provisional.
- Merchant detection is simple ("at/from/to <name>", up to 3 words); cross-topic detection is keyword based; categories are the fixed finance constants; drafts are not linked to a wallet.
- Summaries can be stale until the next day; they only appear after the assistant was used with a model that day.
- Platform status and unverified targets: `docs/tauri-migration.md`.
