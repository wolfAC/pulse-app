# AI Assistant Feature

## Overview

An on-device assistant for **Finance, Health and Performance** questions, connected to the dashboard. Everything runs locally; there is no cloud tier. It sits behind `PREMIUM_FEATURES.ADVANCED_ANALYTICS`.

Design rule: **code does the maths, the model does the wording, the router decides whether the model answers at all.**

## Where things live

`src/features/ai/` (page: `app/(app)/assistant/page.tsx`, one page whose topics are `PlateScreen` tabs, like the other screens; deep links use `?domain=&q=`).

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
- **Read in code first (`calc/read.ts`):** averages, shares, top lists, what-ifs and the rest work with any model or none. It only answers when every word of the question has a place (`search/names.ts` `unknownWords`). Blind set of 70 questions (`calc-eval-blind.json`), first try: 53 right, 15 passed on, 2 wrong; after fixing the misses all are right, so a new blind set is needed for a new fair score.
- **The model reads only what is left:** `CALC_MIN_PARAMS_B = 3`. With smaller models those questions go the ordinary way.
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

## Guided creation (goals; `src/features/ai/creation/`)

"Create a goal" in chat. **The model only turns words into data; code does everything else** (reading, asking, planning, validating, saving). Phase 1 covers goals, typed. Planned: more trackers (one `ActionSpec` each in `registry.ts`), voice in (on-device Whisper) and out. Plan: `/Users/wolf/.claude/plans/as-we-have-a-synthetic-puppy.md`.

- **Pieces:** `types.ts` (`ActionSpec`: fields, `matches`, `fromText`, `fromAnswer`, `fromCorrection`, `buildItems`, `validate`, `describe`), `actions/goal.ts`, `registry.ts`, `dates.ts` (`parseDate`: "30 September", "by June", "next month", "in 3 months"), `session.ts` (pure reducer: `startSession` / `answer` / `correct` return a `Turn`), `grammar.ts` (GBNF + JSON Schema built from the registry), `interpret.ts` (prompt, `groundArgs`, `readWithModel`, `suggestSteps`, `cleanSteps`), `components/plan-card.tsx`.
- **Flow:** `useAssistantChat.ask` calls `handleCreation` before `planAnswer` (so `classifyIntent` is untouched). A message starts a creation only if `spec.matches` (code regex; "savings goal" and "how do I create a goal?" do not). Code reads what it can; a loaded model adds more through one grammar-constrained call, and `groundArgs` drops anything the message does not support (a title must share a word, a date needs date words and not be in the past, a choice must be said). Missing required fields are asked; optional ones (deadline + priority, asked together) once, "skip" is accepted. Then a plan card (name, deadline, priority, context, editable steps). Steps come from a code template (checkpoints spaced to the deadline); a loaded model may suggest 3-5 steps, vetted by `cleanSteps`. Nothing is saved until Save or "yes"; the screen's `savePlan` calls `useCreateGoal` and owns the toasts.
- **While the card is open,** typed fixes ("make it high priority", "change the deadline to 1 March", "rename it to X") patch it; "yes" saves, "cancel" ends. A plain question ("how much did I spend?") is answered normally and leaves the creation open.
- **Gotcha:** the model-ready check is taken once per message (`modelReady`); `llmRef.current.status` is stale right after a model call, which silently skipped the steps call.
- **Tests:** `cypress/e2e/assistant-create-goal.cy.ts` (logic + chat flows). The fake engine can pick replies by prompt (`replyWhen`), because the background dashboard summaries also call it and shift ordered `replies`.
- **Not measured:** tracker/field accuracy of any model on this path (needs an eval set like `calc-eval.json`); small models may read less than code does, which is why code goes first.

## Guided creation: more trackers and voice

- **Trackers (code-first, one `ActionSpec` each in `creation/actions/`):** goal, savings goal (`savings.ts`), habit, event, budget, and in `health.ts` workout, medicine and health reading. Detection is code (`spec.matches`); order in `registry.ts` decides ties. Transactions are not here: "add expense 450 lunch" keeps its own draft card (remembered merchant rule, keywords, model suggestion, then the user picks; a picked category is saved as a rule). Reviews are left out on purpose (8 free-form metrics plus lists; the form is better).
- **Generic card:** `plan-card.tsx` renders one input per `FieldSpec` (text, date, month, time, number, choice); steps only for `planned` specs (goals). `defaults(ctx, args)` fills what the user did not say; `creation/use-creation-saver.ts` owns every write and toast (same mutations as each add form).
- **Voice (desktop app only):** mic button next to Send. `use-voice-input.ts` records with `getUserMedia` + a script processor, stops when the speaker pauses (`voice/audio.ts` `SilenceGate`), resamples to 16 kHz 16-bit and sends raw bytes to Rust `stt_transcribe` (`src-tauri/src/stt.rs`); text comes back and is sent like typed text. No audio is stored; it is in memory only until read. The voice model (about 45 MB: quantized Whisper tiny.en, config, tokenizer; each SHA-256 checked, `STT_MODELS`) downloads once after a consent card; pref `sttModelId`. Replies are read aloud only after the person spoke (pref `aiSpeakReplies`, a speaker toggle) with an on-device voice (`localService` only; if there is none, silence).
- **Why candle, not whisper.cpp:** `whisper-rs` and `llama-cpp-2` each bundle their own ggml, and linking both gave duplicate-symbol errors (two ggml versions in one binary is unsafe). Whisper therefore runs in pure Rust through `candle` (`stt.rs`), with the 80-bin mel filter bank in `src/melfilters.bytes`. Voice models are in `stt-models/`, separate from `models/`, so `llm_delete_models` does not clear them.
- **Platforms:** desktop only. Android and iOS use `stt_unavailable.rs` (`stt_info` says unavailable, the mic button is hidden, typing stays). The web build has no engine either, so no mic. macOS asks via `NSMicrophoneUsageDescription` in `src-tauri/Info.plist`.
- **Voice models (Settings > Voice model, `voice-model-section.tsx`, `use-voice-models.ts`):** Whisper tiny.en (45 MB, default) and distil-medium.en (430 MB). Prefs `sttModelId` (chosen) and `sttDownloadedIds`; the mic hook loads the chosen model and offers its download if it is not on the device. Settings checks a download by loading it once, then frees the memory. Remove-all deletes `stt-models/`. Files are pinned by SHA-256 in `STT_MODELS`. Not offered: large-v3-turbo (multilingual, 128 mel bins; the engine handles 80-bin English models only).
- **Speed:** the audio window is sized to the clip (`window_samples`: clip plus 2 s, 5 to 30 s), not always 30 s. That took distil-medium from about 30 s to about 5 s a phrase (tiny: about 0.45 s) on an Intel Mac CPU, same words. The mel is cut to the window (`pcm_to_mel` always returns 30 s of frames). A shorter window made distil-medium loop a phrase on one clip, so decoding has a token cap from the clip length and `trim_repeat` cuts a repeated phrase.
- **Measured (Mac, CPU, debug build, four clips made with `say`, tiny / distil-medium):** "Create a goal to learn guitar by next month, high priority" heard exactly by both; "Save fifty thousand rupees for a bike by June" exact by both ("50,000"); "Add medicine Metformin five hundred milligrams twice a day" as "Metform in 500 mg" / "met form in 500 milligrams" (names are misheard by both; the card is editable); "I ran five kilometers in twenty eight minutes" as "I ran 5 km and 28 minutes" (tiny) and exactly (distil-medium). Older notes: tiny once heard "Iran 5 km", so the workout reader accepts that.
- **Not verified:** a real microphone in the Mac app (WKWebView's permission prompt), Windows and Linux builds (candle and `tokenizers` compile there in CI only), speed on slow machines, accents and noisy rooms, one model only (English).
- **Tests:** `assistant-create-trackers.cy.ts`, `assistant-voice.cy.ts` (fake microphone, speech engine and voice in `cypress/support/voice.ts`, `visitAssistant({ voice, voiceModelReady })`).

## Voice in browsers, voice model lineup, prescription scan

- **Browser voice:** a plain browser (localhost, the Vercel web build) now has the mic. `getSttEngine` (`voice/stt-engine.ts`) picks, in order: a test engine (`window.__PULSE_STT_TEST_ENGINE__`, or `null` for "none"), the app's native engine, then `WebSttEngine` (`voice/web-stt-engine.ts`): Whisper ONNX 8-bit through `@huggingface/transformers` in `workers/stt.worker.ts` (wasm, one thread). The model files come from Hugging Face on first use and stay in the browser cache (`transformers-cache`); the small WebAssembly runtime is fetched from jsDelivr by the library's default. No audio leaves the page. The branch is behind `NEXT_PUBLIC_TARGET !== "tauri"`, so the desktop and Android builds do not bundle it. The dependency's native packages (`onnxruntime-node`, `sharp`) are never built (`allowBuilds: false` in `pnpm-workspace.yaml`).
- **Model lineup (`STT_MODELS`, `sttModelsFor(kind)`):** each runtime lists only what it can run, three sizes each. Apps (candle, gguf): tiny.en 45 MB (small), distil-medium.en 430 MB (medium), large-v3-turbo 476 MB (big). Browsers (ONNX): tiny.en ~40 MB (small), base.en ~80 MB (medium), small.en ~250 MB (big). Prefs: `sttModelId`, `sttDownloadedIds`, `sttBenchmarks` (ms for a 3 s test clip).
- **large-v3-turbo in the engine:** 128 mel bins (`melfilters128.bytes`, picked by `config.num_mel_bins`) and a multilingual prompt `[sot, <|en|>, <|transcribe|>, <|notimestamps|>]` (`prompt_tokens`); every token above end-of-text is suppressed. Measured on the Mac (Intel, release): "Create a goal to learn guitar by next month. High priority" 5.5 s, "Save 50,000 rupees for a bike by June" 6.3 s, "Add medicine metformin 500 milligrams twice a day" 6.3 s (the name right, which tiny and distil-medium miss), "I ran 5 kilometers in 28 minutes" 7.2 s. All exact. Heavy for phones.
- **Android audio:** the webview cannot carry a raw command body (it falls back to JSON), so Android sends base64 through `stt_transcribe_b64`; desktop keeps raw bytes (`stt_transcribe`). The decoder is in `stt.rs` (no new crate).
- **Settings > Voice model** works like Assistant model: radio list with tier badge, size, Downloaded/Not downloaded and a fit label; choosing a model that is not on the device opens "Download X first?"; a download is a load then a release, with the shared progress panel; "Check my device" times a 3 s tone per downloaded model (a worst case, labels set for it in `utils/voice-fit.ts`); "Delete downloaded voice models" asks first.
- **Prescription scan (Health tab):** the camera button on Health opens the same scanner dialog as bills (`BillScanner kind="prescription"`) with its own tips, a "Printed prescriptions only. Handwriting can't be read." notice and its own tips pref (`aiRxTipsSeen`). The photo is read by the same on-device OCR but **twice** (`readBillText(..., { passes: 2 })`, one engine): first as it is, in the engine's reading order, then with light and dark swapped and the words put back into rows by position (`rowsFromWords`, which keeps a table row on one line). Small screenshots are enlarged (`scaleForOcr`, short edge about 1600 px) and a very dark page (a dark-mode screenshot) is read inverted first. `parsePrescriptionPasses` parses both texts and joins them, so a medicine either pass found is kept and the fuller read wins. `utils/prescription-parser.ts` (plain code) reads each medicine: numbered lines, "Tab ..." lines, rows of a medicine table (header like Medicine Name / Duration / Dosages, no dose needed), and brand lines under a generic name (the generic goes to Notes). An entry must show a form, a dose, a schedule or a duration, so "? CXR" or "Other Nebuliser" never become cards; a schedule attaches only to the entry just above it. It understands 1-0-1 (also with the letter O, `O--O--O`), `8 hourly`, `3 day(s)` and `- 6 Months`. Per line: name, dose and unit, how often (1-0-1, OD, BD, TDS, SOS, weekly), and keeps what the three frequencies cannot say (3 times a day, after food, for 5 days) in the card's **Notes** field. One editable "add medicine" card per medicine (the guided-creation card and saver), nothing saved until each is confirmed. No medicines found: it says it can only read printed prescriptions (and that the photo looks handwritten or blurry when the text is mostly broken words). Names and doses can be misread, so the message tells the person to check each card against the paper.
- **Not verified:** the prescription scan with a real camera photo of paper (tested with a printed-style image rendered in the browser, read by the real OCR: 4 of 4 medicines right); the base and small browser models transcribing speech (they load; tiny was checked end to end); Notes saved to the database from a scanned card (the saver passes it, not exercised); specs `assistant-prescription.cy.ts` and the Voice Settings tests were written but not run.

## Dashboard connection

Design rule, same as creation: **code decides what is true, the model only chooses and words.**

- **Summaries:** every Insights card (finance, health, habits, goals, performance) can show a two-sentence AI summary above the rule-based bullets: what stands out, then one small next step. Habits and goals have no chat tab; their facts come from `buildSummaryContext` (`ai-context.ts`) and they borrow the performance prompt. A summary whose numbers are not in the facts is thrown away (`verifyNumbers`). The card says "Written on this device" with the time.
- **Storage:** `aiInsightsCache` rows with `insightType` `ai_narrative` (one per module) and `ai_focus` (one per user). Device-local. The analytics worker keeps every `ai_*` row when it refreshes insights.
- **Who writes them:** `useNarrativeGenerator` (once per job per local day, never while a question is pending, never retried in a loop). It runs (1) on the assistant page whenever a model is loaded, and (2) on the dashboard **only when the person taps "Write AI summaries"** (`use-dashboard-summaries.ts`): the button shows only if the model chosen in Settings is already on the device (`aiDownloadedModelId === aiModelId`, so it never starts a download), loads it, writes what is out of date, then unloads it. The model is per screen (`useLLM` releases it on unmount), so the dashboard cannot reuse one the assistant had loaded. After a finished run the button stays away until the day or the set of insights changes.
- **Focus strip ("Focus today", `insights-focus.tsx`, pure logic in `insights/utils/focus.ts`):** the three insights to look at first, across all topics. Without a model code orders them by urgency (`urgency`: at risk/overdue/over budget/negative first, warnings, notes, good news last). With a model, one background call is given the numbered list and must answer `{"top":[n,n,n]}` (llama.cpp grammar `FOCUS_GRAMMAR`, WebLLM `focusJsonSchema`); `parseFocusReply` keeps only integers in range, no repeats, at most 3. The pick is stored as the insights' own texts plus a signature of the set (`candidateSignature`); `pickFocus` uses it only if the signature matches today's set and every text is still there, else falls back to urgency order. The model is not asked when there are three insights or fewer. The strip says "Picked on this device" or "Most urgent first". The model never writes an insight.
- **Next steps (`insights/utils/insight-actions.ts`):** a link next to an insight in the cards and the focus strip, matched on the worker's fixed wording ("See budgets", "Log a workout", "Open habits", "Review goals"...). It only opens the assistant with a question (the existing `?q=` deep link, so "Log a workout" starts guided creation) or a page. Nothing is done by tapping it.
- `AskAiLink` (premium users only) deep links from the Savings, Productivity, Health and Spending cards, and a header link.
- Tests: `insights-ai.cy.ts` (pure logic, focus strip, write-on-request, bad pick, model not on device, model fails to start), `assistant-dashboard.cy.ts`.
- **Not verified:** the written summaries and the pick with a real model on a phone; small models may give a flat summary or an unusable pick (both are discarded safely, and a measured accuracy for the pick has not been taken).

## Testing

Cypress specs in `cypress/e2e/assistant-*.cy.ts`; `assistant-native` stubs the Tauri bridge. Helpers: `cypress/support/assistant.ts` (`visitAssistant`, fake engine, `seedModuleAnalytics`). Premium in tests: `localStorage["pulse:e2e-premium"]="1"` (non-production only). Files imported by specs must use relative imports (the Cypress bundler does not resolve `@/`). Seed data through `typedDb` so the Dexie bridge fires. Real-model check: `cargo test --release llm::tests::real_model -- --ignored --nocapture` in `src-tauri`.

## Known limits

- Rules: a number inside a fact is not trusted by the number check (a quoted figure triggers the retry and then the plain-facts fallback); dashboard summaries ignore style rules; no "learned from chat" marker (would need a field on the synced rows); only the 0.5B model has been measured for reading rules.

- Calculations: not run on a real WebLLM engine (`response_format` is wired only), on Android, or on a phone; 3B is slow on CPU (about 15 s per question); a spec reading is wrong 15% of the time even on 3B. Health and follow-ups ("and last month?") are not covered.
- No real device has been benchmarked: `RECOMMEND` thresholds and `speedFactor` are provisional.
- Merchant detection is simple ("at/from/to <name>", up to 3 words); cross-topic detection is keyword based; categories are the fixed finance constants; drafts are not linked to a wallet.
- Summaries can be stale until the next day; they only appear after the assistant was used with a model that day.
- Platform status and unverified targets: `docs/tauri-migration.md`.

## The session outlives the screen

- `src/features/ai/session/use-assistant-session.ts` owns the model, the threads, the running answer and saving them. It runs
  in the app's frame (`AssistantSessionRunner` in `app-layout-client.tsx`, loaded when the assistant is first opened), so
  leaving the screen interrupts nothing. `assistant-screen.tsx` only shows it, through `useRunningSession()`.
- Away from the assistant the model is released after 5 idle minutes, and no dashboard summaries are written.
- `use-answer-notice.ts` sends a system notification when an answer is final and its topic is not on screen. Android:
  `AnswerNotifications.kt`, where `AnswerService` (a short service, about 3 minutes) keeps the app awake meanwhile. A tap
  opens `/assistant?domain=…&chat=<id>`. Desktop uses the notification plugin, which can't report the tap.
- Before saying "no numbers yet" the chat counts again (`recount`), because the saved summary can be missing or old.
- Native models: `<file>.gguf.ok` marks a checked file. A complete file without it is checked again, not downloaded.
- Questions about somebody by name ("how much did I send to Hari this year") are counted in code from the transactions
  (`calc/person.ts`): the model only gets totals per month and category, without names.

## Searching the records first (`src/features/ai/search/`)

- `planAnswer` searches the stored records (`records`: transactions, health logs, reviews as slim rows) before any model is
  asked. `question.ts` reads the period, the comparison and words like "most"; `finance.ts`, `health.ts` and `performance.ts`
  do the search and all the maths.
- `Found.answer` is the whole answer when the figures say it all (source `shortcut`, no model). Otherwise `Found.lines` are the
  model's only facts instead of the summary, which keeps the prompt short, and are shown under its answer ("Show figures").
- A search returns null when the records can't tell (budgets, debts, savings rate): the summary is used, as before.
- With no period named it is this month, or the latest month that has records. A running month is compared with the same days.
- Notes of transactions, health notes and medicines are not searched. A day's health value is its latest entry.
