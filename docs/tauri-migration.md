# Tauri 2 migration

Tracks the move from Electron (`../electron-app-generator`) and the Android TWA to Tauri 2
(desktop + Android + iOS). The hosted Vercel API stays; the Tauri app is a static frontend.

## Phase 0 - decisions

| Item | Decision |
| --- | --- |
| Bundle id | `dev.wolf.zenso.app` (personal `dev.wolf.<project>.app` id; was `dev.wolf.zenbu.app`, `dev.wolf.pulse.app` and `com.pulse.app` before that. The existing Play TWA listing still uses `com.pulse.app`, so this installs as a separate app) |
| App name | Zenso (Pulse until 2026-12-26, then Zenbu until 2026-12-28, see below) |
| URL scheme | `zenso://` (deep links) |
| Window | 1400x900, min 1000x700 |
| Frontend | static export (`out/`) built with `NEXT_PUBLIC_TARGET=tauri` |
| API | existing hosted Vercel `/api/*` routes via `API_BASE` |
| Google sign-in | system browser + PKCE + `127.0.0.1` loopback (reuse `auth-electron.ts` design) |

### Rename from Pulse to Zenso (2026-12-28)

Pulse became Zenbu on 2026-12-26 and Zenso two days later. v0.2.0 was built as Zenbu but only exists as a draft
release; don't publish it.

Changed both times: the visible name, the bundle id, the `zenso://` scheme, the Cargo package, the iOS project and
the release file names. The first release is India only.

**Logo (2026-12-28):** "Whole", a circle cut in two by a Z, the same under both Z names: navy `#0B1736`, pale `#B7C5FF`, blue `#5468FF`.
The shapes live in `src/components/ui/zenso-logo.tsx`; `public/brand/*.svg`, `app/icon.svg`, the link preview, the
Android vectors and all PNG icons are copies. The launch splash opens along the same cut. Its 160px mark
(`.splash-mark` in `app/globals.css`) must stay the size of the native Android splash icon
(`drawable-v24/ic_launcher_foreground.xml`, shown at 288dp), or the logo jumps when the page takes over. On Android
both splashes take their colours from the phone's light/dark setting, not the app's theme, for the same reason.

**Kept on purpose, do not rename:**
- Stored data: `PulseFinanceDB`, `pulse-prefs`, `pulse-session`, `pulse_search_history` and the Drive file
  `pulse-backup.json`. A new name would hide people's existing data and backups.
- Names that live outside this repo: `PULSE_*` env vars and CI secrets, `pulse-release.keystore`, the GitHub
  repo, the support email and the Vercel address (web data is tied to it).
- The older work-history headers `pulse-work-history` and `zenbu-work-history` in `utils/work-history.ts`, so files
  made before the renames still import.
- The legacy Electron build (`pulse://local`, `build-pulse-electron.mjs`, `electron-install.mjs`), which is
  due for removal.

A new bundle id is a new app to every OS. An installed Pulse or Zenbu copy stays next to Zenso, and its data
only moves through a Drive backup or the JSON export.

Needs the owner:
1. Google Cloud: an Android OAuth client for `dev.wolf.zenso.app` with the signing key's SHA-1 (until then
   Android falls back to signing in through the browser), the bundle id on the iOS client, and the app name on
   the consent screen.
2. Play Console: a new app for this id, with India as the only country.

### Still open (needs owner input)

- Update-server host (plan: GitHub Releases `latest.json`)
- Signing identities (Apple Developer ID, Windows cert, Tauri updater key)
- API protection: prefer a production API domain without Vercel Deployment Protection so no bypass
  secret ships in the app
- Google **Desktop** OAuth client (loopback) and Android/iOS OAuth clients

### Prerequisites on this machine (checked 2026-12-05)

| Tool | Status |
| --- | --- |
| Rust (`cargo`/`rustc` 1.99) | installed |
| `@tauri-apps/cli` 2.13 | installed (devDependency) |
| Full Xcode (iOS, simulator) | **missing** - only Command Line Tools |
| Android SDK/NDK (`ANDROID_HOME`) | **missing** |

Desktop (Phases 1-6) is unblocked. Android (7) and iOS (8) need the SDKs installed first.

### Spike note

The WKWebView spike (IndexedDB, Web Workers for pdf/statement parser and reminder worker) needs the
static export from Phase 1, so it runs at the end of Phase 2 when the shell can load `out/`.

### Origins to allow later (Phase 3)

`tauri://localhost` and `http://tauri.localhost`, currently only `pulse://local` in `next.config.ts`,
`vercel.json`, `proxy.ts`, `src/lib/cors.ts`, `src/lib/electron-fetch.ts`.

## Phase 1 - static export build (done)

`pnpm build:tauri` (or `build:tauri:prod` with `.env.prod`) runs `scripts/build-tauri.mjs`:

- Copies `app/`, `src/`, `public/` and config into `.tauri-build/`, minus `app/api`,
  `app/opengraph-image.tsx`, the service worker and the `@modal` intercepting routes (static export
  does not support them; the full-page add/edit routes render the same dialogs). The working tree is
  never modified.
- Builds with `NEXT_PUBLIC_TARGET=tauri` (`next.config.ts`: `output: "export"`, unoptimized images,
  no Sentry/Serwist, no `headers()`), then writes `out-tauri/` (the Tauri `frontendDist`).
- Inlines only `NEXT_PUBLIC_*` vars and drops `NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP`; the Vercel
  bypass secret is never read. Verified: neither secret appears in `out-tauri/`.

`[id]` edit routes: kept `/<feature>/edit/<id>` URLs. Each `edit/[id]/page.tsx` is now a thin server
wrapper (`generateStaticParams` -> `_placeholder_`) around `edit-client.tsx`; `useEditParam` reads the
real id from the URL. Known limitation (same as Electron): hard-reloading directly on an edit URL
falls back to the app shell, because only the placeholder page exists in the export.

Other: service-worker registration skipped for the tauri target; `auth-web-popup.ts` uses `API_BASE`.

## Phase 2 - Tauri desktop shell (done)

- `src-tauri/`: Tauri 2 shell (`dev.wolf.zenso.app`, 1400x900, min 1000x700), `frontendDist: ../out-tauri`,
  CSP for Firebase/Google/Sentry/EmailJS/Razorpay/Vercel API, capability allow-list (core, opener,
  notification, dialog, http scoped to `*.vercel.app` + Google token endpoints). Single-instance on
  desktop. Icons generated from the Electron asset (`pnpm tauri icon`).
- `script-src` keeps `'unsafe-inline'` and sets `dangerousDisableAssetCspModification: ["script-src"]`:
  Next's static export relies on inline hydration scripts and Tauri's hash injection would otherwise
  disable `'unsafe-inline'`. Revisit if Next gains nonce support for static export.
- `src/lib/desktop/tauri-bridge.ts` implements `DesktopAPI` on Tauri plugins and installs
  `window.desktop` (via `src/providers/desktop-bridge.tsx`), so `useDesktop`, login and Drive are
  untouched. Stubs that reject/no-op explicitly: OAuth loopback (Phase 4), deep links, updater,
  secure store (Phase 5).
- Commands: `pnpm tauri dev`, `pnpm tauri build` (runs `build:tauri`).
- Verified: `cargo check` clean; `pnpm tauri build --debug --no-bundle` builds; the binary launches and
  stays running. **Not verified by me:** visual behavior in WKWebView (IndexedDB, Web Workers for the
  pdf/statement parsers and reminder worker). That spike still needs a manual pass with `pnpm tauri dev`.
- The http scope accepts bare origins: an empty path becomes `*` and matches every path.

## Phase 3 - network, CORS and API protection (done)

- Native requests: `electronFetch` -> `window.desktop.fetch` -> `@tauri-apps/plugin-http` (wired in
  Phase 2's bridge); no CORS involved, scope limited in `capabilities/default.json`.
- Plain `fetch` callers (payments, `SyncProvider`, `google-exchange`, drive callback) are covered by a
  real CORS allow-list: `src/lib/allowed-origins.ts` (adds `tauri://localhost`,
  `http(s)://tauri.localhost`), used by `proxy.ts` (now matching all `/api/*`) and `src/lib/cors.ts`.
- Removed the static single-origin `Access-Control-Allow-Origin: pulse://local` headers
  (`vercel.json` deleted, `headers()` dropped from `next.config.ts`); they cannot express several
  origins and would conflict with the proxy.
- Verified against a dev server: preflight from `tauri://localhost` and `http://tauri.localhost`
  returns allow headers (including `/api/payment/*`), an unknown origin gets none.
- Bypass secret: nothing in the app reads `VERCEL_AUTOMATION_BYPASS_SECRET` and neither it nor the
  desktop client secret appears in `out-tauri/` (grepped against `.env.prod`/`.env.preview`).
  **Decision needed from you:** the production API host must not be behind Vercel Deployment
  Protection (use a custom domain or exempt `/api/*`), because the app can no longer send the bypass
  header. Then add that host to the http scope and CSP `connect-src` if it is not `*.vercel.app`.

## Phase 4 - Google sign-in and Drive connect (done, needs a manual end-to-end pass)

- `src-tauri/src/oauth.rs`: one-shot loopback listener on `127.0.0.1:<random port>` (commands
  `start_oauth_server` / `stop_oauth_server`). It ignores favicon/probe requests, answers the browser
  with a "you can close this tab" page, emits `oauth-callback` with the request path and shuts down
  (5 minute timeout). The system browser is opened through the opener plugin.
- `google_token_request` command does the Google token exchange/refresh natively. The Desktop client
  secret is compiled in from `PULSE_GOOGLE_DESKTOP_CLIENT_SECRET` (build-time env, `option_env!`),
  so it is no longer in the JS bundle. The command only accepts the fields of the two grants Zenso
  uses, never a caller-supplied `client_secret`, and codes are only redeemable for loopback redirects.
  Note: a secret in a shipped binary is extractable; Google treats Desktop client secrets as
  non-confidential, and PKCE is what protects the flow.
- `src/lib/desktop/google-token.ts` (`requestGoogleToken`) replaces the three in-browser exchanges
  (`auth-electron.ts`, `useDrive.ts`, `drive-transport.ts`); it falls back to the old
  `NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP` path only for the legacy Electron shell.
- PKCE (`pkce.ts`), the Firebase `signInWithCredential` step and the Drive Firestore token model are
  unchanged.
- Verified: Rust tests (callback parsing, form validation, and a real TCP round trip against the
  listener on a mock Tauri app), `pnpm check`, debug build with a fake secret (present in the binary,
  absent from `out-tauri/`).
- **Not verified (needs you):** a real Google sign-in and Drive connect/backup/restore on desktop.
  Run with `PULSE_GOOGLE_DESKTOP_CLIENT_SECRET=<secret> pnpm tauri dev` (or `build`), with
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP` set. Also check the Firebase Web API key's application
  restrictions in Google Cloud: requests from `tauri://localhost` have no useful Referer, so an
  HTTP-referrer restriction can reject them.

## Phase 5 - native features (done, updater moved to Phase 6)

- Notifications: `BrowserNotifications.send` uses `window.desktop.notify` (plugin-notification, asks
  for permission on first use) in the desktop shell; the reminder worker is unchanged and still only
  fires while the app is open.
- Export: settings export uses the native save dialog + `plugin-fs` (`DesktopAPI.writeTextFile`,
  Tauri only; the dialog adds the picked path to the fs scope). Cancelling shows no toast. Web keeps
  the blob download. Import keeps the `FileReader` flow. `public/parsers/*` and the pdf worker are
  present in `out-tauri/`.
- Deep links: `zenso://` registered (`plugins.deep-link`), single-instance forwards the URL to the
  running window, `DesktopAPI.onDeepLink` delivers the launch URL and later ones. Nothing in the app
  consumes deep links yet.
- Single-instance: done in Phase 2.
- Updater: **moved to Phase 6.** The plugin requires a signing public key and an endpoint, which are
  created together with the release pipeline; configuring it earlier fails at launch.
  `checkForUpdates` returns `{ status: "unsupported" }` until then.
- Secure store (keyring): not implemented; nothing in the app calls it, it rejects explicitly.
- Verified: `pnpm check`, `cargo test`, debug build, launch stays up. Not verified by me: a real OS
  notification, the save dialog, and a deep-link launch (these need a hands-on pass, deep links also
  need a bundled build on macOS).

## Phase 6 - packaging, signing, updates and CI (built, needs your one-time setup)

- Targets: `bundle.targets: "all"` gives macOS `.app`/`.dmg`, Windows NSIS `.exe` + `.msi`, Linux
  `.deb`/`.rpm`/AppImage. Electron's `pkg`, `portable` and mac `zip` have no Tauri equivalent.
- Verified locally: `pnpm tauri build --bundles app` produces `Zenso.app` (9.6 MB), registers the
  `zenso` URL scheme in Info.plist, and the bundled app launches. macOS prints a warning that
  `dev.wolf.zenso.app` ends in `.app`; the id follows the personal `dev.wolf.<project>.app` convention,
  the warning is harmless.
- Updater: `tauri-plugin-updater` + `process` (desktop only, `capabilities/desktop.json`) are loaded
  at startup **only if** the merged config has `plugins.updater`. That config lives in
  `src-tauri/tauri.release.conf.json` (also enables `createUpdaterArtifacts`), passed by CI via
  `--config`. Endpoint: `https://github.com/wolfAC/pulse-app/releases/latest/download/latest.json`.
  The app checks once on launch (`useDesktopUpdates`) and shows an "Install & restart" toast.
- CI: `.github/workflows/release-tauri.yml` builds macOS (arm64 + x64), Linux and Windows with
  `tauri-action` on `v*` tags (or manually) and creates a **draft** release with `latest.json`.
  A guard job fails until the updater public key is set.
- Not run: the workflow itself, signing, notarization, and an actual N -> N+1 update. None can be
  exercised before the setup below.

### One-time setup (yours)

1. Updater key (do not reuse keys from other projects):
   `pnpm tauri signer generate -w ~/.tauri/pulse.key`, keep the password, then put the **public** key
   in `src-tauri/tauri.release.conf.json` (replace `REPLACE_WITH_PULSE_UPDATER_PUBLIC_KEY`).
2. GitHub repo secrets: `TAURI_SIGNING_PRIVATE_KEY` (contents of `pulse.key`),
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `PULSE_ENV_PROD` (the NEXT_PUBLIC_* lines of `.env.prod`),
   `PULSE_GOOGLE_DESKTOP_CLIENT_SECRET`.
3. macOS signing/notarization (needs the paid Apple Developer Program): `APPLE_CERTIFICATE`,
   `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`
   (app-specific), `APPLE_TEAM_ID`. Without them macOS builds are unsigned.
4. Windows code signing is not configured (needs an OV/EV certificate); installers are unsigned and
   trigger SmartScreen until one is added.
5. Local release build: `PULSE_ENV_FILE=.env.prod PULSE_GOOGLE_DESKTOP_CLIENT_SECRET=... pnpm tauri build`.

## Phase 7 - Android (built and run on an emulator; TWA not retired yet)

- `src-tauri/gen/android/` generated by `tauri android init` and committed (package `dev.wolf.zenso.app`,
  minSdk 24). Release signing reads `gen/android/keystore.properties` (gitignored: `storeFile`,
  `storePassword`, `keyAlias`, `keyPassword`); it **must stay the same key for every release of
  this id**. The id changed from `com.pulse.app`, so Play treats it as a new app (new listing), not an
  update to the old one. Without the file release builds are unsigned.
- Build (this machine has SDK, NDK 28, JDK 21, Rust Android targets):
  ```
  export ANDROID_HOME=$HOME/Library/Android/sdk NDK_HOME=$ANDROID_HOME/ndk/28.2.13676358
  export JAVA_HOME=<JDK 21>   # AGP 8.x supports JDK 11-21
  PULSE_ENV_FILE=.env.prod pnpm tauri android build --debug --target aarch64 --apk
  PULSE_ENV_FILE=.env.prod pnpm tauri android build --aab        # Play bundle (needs keystore)
  ```
- **Verified on an Android 17 emulator** (installed the APK, drove the WebView over CDP): the app
  renders onboarding, `window.desktop` is installed (origin `http://tauri.localhost`), IndexedDB and
  Web Workers work, IPC works (`getVersion`), the mobile bridge omits `writeTextFile` so settings export
  falls back to the in-page download, and the updater reports `unsupported` (desktop only).
- **Correction to my Phase 2-6 notes:** desktop builds made before this phase were produced without the
  `NEXT_PUBLIC_FIREBASE_*` values (staging has no env files), so they boot into the error screen
  (`auth/invalid-api-key`). "The binary launches and stays running" did not prove it rendered. Fixed:
  `build-tauri.mjs` now loads `--env` / `PULSE_ENV_FILE` / `.env.local` and **fails the build** when the
  Firebase config is missing. Desktop rendering itself has still not been checked by me (WKWebView has
  no remote debugging); rebuild with `PULSE_ENV_FILE=.env.prod` and open it.
- Sign-in on Android reuses the Phase 4 loopback flow (`isDesktop` is true in the Tauri WebView) with
  the Desktop OAuth client. This deviates from the plan (Android OAuth client + custom-scheme deep link)
  to avoid creating a new client; Google officially supports loopback for Desktop clients, not Android
  clients, and Android may suspend the app while the user is in the browser. **Untested:** actual sign-in.
  If it proves flaky, switch to an Android client with a reverse-client-id scheme (no secret needed).
- Untested: notifications on a device (Android 13 permission prompt), `<a download>` export on Android,
  safe-area layout beyond the onboarding screen, an x86_64 build (only aarch64 was built; the emulator
  ran it through ARM translation).
- Not done on purpose: `build-pulse-android.mjs` and the `isTWA` branch stay until parity is confirmed
  on a real device and the Play track is switched (Phase 9).

## Phase 8 - iOS (blocked on prerequisites, nothing generated)

Checked 2026-12-05: no full Xcode (only Command Line Tools), no iOS Rust targets, no CocoaPods, no
code-signing identity. `tauri ios init` cannot run, so no `gen/apple/` exists yet.

To unblock (yours):
1. Install Xcode from the App Store, open it once, then `sudo xcode-select -s /Applications/Xcode.app`.
2. `rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios` and `brew install cocoapods`.
3. Enrol in the Apple Developer Program, note the Team ID, and set it as `bundle.iOS.developmentTeam`
   in `src-tauri/tauri.conf.json` (or `APPLE_DEVELOPMENT_TEAM`).
4. `pnpm tauri ios init`, then `PULSE_ENV_FILE=.env.prod pnpm tauri ios dev` on the simulator.

Expect these to need work once it runs (same checks that passed on Android):
- Sign-in: loopback is not an option on iOS for Google; use an iOS OAuth client with the reverse
  client-id scheme registered under `plugins.deep-link.mobile` and PKCE without a client secret.
- Mobile bridge details already apply (no `writeTextFile`, no updater); verify the in-page JSON export.
- Keyboard and safe-area handling, IndexedDB persistence and Web Workers in WKWebView.
- App Store review: confirm whether Apple's in-app purchase rules apply to the Razorpay Premium flow
  before shipping (open risk from the plan).

## Phase 9 - testing, data migration and cutover (partly done; cutover intentionally not started)

### Done
- New `cypress/e2e/desktop-bridge.cy.ts` (4 tests, passing): desktop export through the native dialog +
  write, cancel (no write, no toast), write failure (destructive toast), and a due habit reminder
  delivered through `window.desktop.notify`. It stubs `window.desktop` like `drive-sync.cy.ts`.
  (The old settings test clicked the "Export Data" row label, never the button, so it never exercised
  export; the new tests target the button.)
- Regression run of the web suite against the edit-route refactor (Phase 1), on the dev server:
  `habits` 12/12, `goals` 11/11, `events` 8/8, `notifications` 3/3, `settings` export passes.
- **Failures that are not from this migration.** The same specs were run against a scratch export of the
  pre-migration commit `1cc3ff1` (webpack dev server). These fail there too: finance (budget month/year
  filter, Analytics budget-vs-actual, mobile FAB, 60-transaction count), learning (re-edit course
  rating/hours), performance (duplicate review), health (duplicate workout, medicine pre-fill).
  Only one failure differs: `settings` "AMOLED black" fails on the Turbopack dev server
  (`lab(0 0 0)` vs the expected rgb/oklch) and passes under webpack with my code, so it is a Turbopack
  colour-serialization difference, not a regression. Some first-test timeouts are cold-compile flakes.
  These pre-existing failures are worth a separate look.

### Not done (needs you, or a decision)
- Desktop smoke tests per OS: `tauri-driver` has no macOS WKWebView driver, so only Windows/Linux CI is
  possible; not written because it cannot be run here.
- Verifying desktop rendering, real Google sign-in, Drive backup/restore, notifications and the update
  flow on each OS (see Phases 4-6).
- Data migration for existing Electron users: the origin changes (`pulse://local` -> `tauri://localhost`),
  so IndexedDB/localStorage do not carry over. Announce Drive backup/restore or the JSON export
  (Settings > Export) before switching.
- Removing Electron (`build-pulse-electron.mjs`, `electron-install.mjs`, `electron:*` scripts, the
  `pulse://local` origin in `allowed-origins.ts`, the secret fallback in `google-token.ts`, the TWA
  script and `isTWA`) is deliberately **not** done: do it after the staged rollout (internal build ->
  GitHub pre-release -> default download) confirms parity.

## On-device assistant (WebLLM) on Tauri

The `/assistant` page has two engines behind one interface (`LLMEngine`): WebLLM in a Web Worker on the
web (needs WebGPU), and a **native llama.cpp engine inside the Tauri app** (`src-tauri/src/llm.rs`,
`src/features/ai/engines/native-engine.ts`). The app picks native when `llm_device_info` answers, and
falls back to WebLLM otherwise.

### Native engine (Phase 10)
- **Binding:** `llama-cpp-2` (llama.cpp). Chosen after a spike: it builds with the Mac toolchain in about
  2 minutes and with the Android NDK (arm64) in about 5. Candle and mistral.rs were not tried.
- **Commands:** `llm_device_info`, `llm_load` (download with resume, SHA-256 check, load), `llm_chat`
  (streams tokens over a `Channel`, reports speed), `llm_abort`, `llm_unload`, `llm_delete_models`.
  They are app commands, so no capability entry is needed; downloads use `reqwest` in Rust, not
  `plugin-http`, so the CSP and the HTTP allow-list do not apply to them.
- **Models:** the same three Qwen2.5 sizes as GGUF `Q4_K_M` files, with size and SHA-256 in
  `LLM_MODELS[].gguf`. They are stored in `<app local data>/models/`, once verified a `.ok` marker skips
  re-hashing, and the files are kept between launches.
- **GPU is off by default.** The Mac used for development is a 2018 **Intel** MacBook Pro (i7-8850H) with a
  discrete Radeon Pro 560X. There Metal gave about 4 tokens/s and the CPU about 59 tokens/s for Qwen2.5 0.5B
  (same prompt, release build). llama.cpp's own log for that GPU shows why this is expected: no unified memory
  (weights and results cross PCIe), no simdgroup matrix multiply, no simdgroup reduction, no bfloat, so it
  falls back to slow generic kernels. This says nothing about Apple Silicon (unified memory, all of those
  features), which has **not been tested**. `PULSE_LLM_GPU_LAYERS=999` turns offload on (macOS builds only,
  the `metal` feature is compiled in there); measure on an M-series Mac, then decide whether to default it on
  for `aarch64-apple-darwin`.
- **Verified:** a real download, hash check, load and reply on an Intel Mac (x86_64, CPU) via
  `cargo test --release llm::tests::real_model -- --ignored --nocapture` (answer correct, abort works);
  the app crate compiles for macOS and for `aarch64-linux-android`; the TypeScript engine against a
  stubbed bridge (`assistant-native.cy.ts`).
- **Not verified:** running on Android (compile only), Windows, Linux (no build attempted; CI now installs
  `cmake` and `libclang-dev` for Linux), any real phone. iOS: no native engine, the commands are a stub
  (`src-tauri/src/llm_unavailable.rs`) that reports "not available"; the stub was compiled on the Mac only.
- **Cost:** the llama.cpp C++ build adds minutes to every platform build, and the app binary grows.

### Done
- CSP `connect-src` allows the model hosts: `huggingface.co`, `*.huggingface.co`, `*.hf.co` (weight
  files redirect there) and `raw.githubusercontent.com` (the compiled model libraries). `worker-src`
  already had `'self' blob:` and `script-src` has `'wasm-unsafe-eval'`.
- The Tauri build has no service worker, so nothing can precache weights there. On the web build the
  service worker (`app/sw.ts`) now sends the same hosts through `NetworkOnly`, ahead of the default
  `cross-origin` rule, so weights are stored once, by WebLLM, and not copied into a second cache.
- The model is unloaded and generation aborted when the person leaves `/assistant`
  (`use-llm.ts` cleanup; covered by `assistant-platform.cy.ts`).
- Without WebGPU the page says so in platform terms (desktop web view, Android, iOS, browser) and the
  simple questions that need no model still work.
- `/assistant` (uses `useSearchParams`) is part of the static export (`pnpm build:tauri` passes).
- `pnpm build` crashed before this phase inside Sentry's source-map step when `SENTRY_AUTH_TOKEN` is not
  set. The step is now skipped without a token; builds with a token behave as before.

### Not verified (needs a device or OS)
- WebGPU availability in each web view (only matters when the native engine cannot start): WKWebView on
  iOS, WebView2 on Windows, WebKitGTK on Linux, Android System WebView.
- A real model download and a real reply on any Tauri target except macOS (see the native engine above).
- Whether very large downloads survive the Android WebView being backgrounded.
- iOS stays blocked on a full Xcode install.

## Releasing via GitHub (with auto-update)

The repo is public, so installed apps can read releases without logging in.

**How updates reach users**
- **Desktop (macOS/Windows/Linux):** Tauri's updater reads
  `https://github.com/wolfAC/pulse-app/releases/latest/download/latest.json` (written by `tauri-action`,
  signed with the minisign key whose public half is in `src-tauri/tauri.release.conf.json`). On launch
  the app offers *Install & restart*.
- **Android:** the updater plugin does not support Android, so the app calls
  `GET /repos/wolfAC/pulse-app/releases/latest`, compares `tag_name` with the installed version and, if
  newer, offers *Download* which opens the `.apk` asset in the browser (the user taps to install).
  Logic: `checkAndroidUpdate` in `src/lib/desktop/tauri-bridge.ts`; the prompt is
  `src/hooks/useDesktopUpdates.tsx`; HTTP scope is in `src-tauri/capabilities/default.json`.
- Both only see **published** releases. The workflow creates a **draft**; publishing it is the rollout.

**Cutting a release**
1. Bump the version in `src-tauri/tauri.conf.json` **and** `package.json` (the workflow fails if either
   differs from the tag).
2. Commit, then `git tag vX.Y.Z && git push origin main vX.Y.Z`.
3. `.github/workflows/release-tauri.yml` builds macOS (arm64 + x64), Linux, Windows, and a signed Android
   APK, and attaches everything to a draft release `vX.Y.Z`.
4. Smoke-test the installers from the draft, then **Publish** it. Installed apps pick it up on next launch.

**Secrets (Settings > Secrets and variables > Actions)**
| Secret | Used by | Notes |
|---|---|---|
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | desktop updater signing | key in `~/.tauri/pulse.key`; losing it strands installed apps |
| `PULSE_ENV_PROD` | all builds | the `NEXT_PUBLIC_*` lines only (no client secret) |
| `PULSE_GOOGLE_DESKTOP_CLIENT_SECRET` | all builds | compiled into the Rust binary, never the JS bundle |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | Android job | **must be the same key for every release**, or Android refuses the update |
| `APPLE_*` (optional) | macOS signing/notarization | unsigned macOS builds trigger Gatekeeper warnings |

**Caveats**
- A GitHub-distributed APK is signed with its own key, so it cannot update or coexist with a Play Store
  install of `dev.wolf.zenso.app` (different signature). Pick one channel per device.
- The first release only proves the pipeline. To prove the updater, install vX, publish vX+1, and confirm
  vX offers the update (not yet done).

## Edit routes in the static export (no page reload)

The export contains one `/<feature>/edit/_placeholder_` page per edit route, not one per record. Opening
`/habits/edit/<id>` made Next's client router request a `.txt` payload that does not exist and fall back to
a **full page load** (the app reloaded on every Edit).

- `src/lib/desktop/static-edit-routes.ts` (installed from `DesktopBridge`, Tauri only) rewrites those
  requests to the placeholder payload, so the navigation stays client-side and the address bar keeps the
  real id. Same idea as the Electron protocol handler.
- `src/hooks/useEditParam.ts` reads the id with `usePathname()`. It used to read `window.location`
  during render, which is still the previous URL on the first render of a client-side navigation, so
  the id came back empty and the edit dialog never rendered.
- Verified on a Poco (Android, debug build): real touch on a goal's Edit button -> `/goals/edit/<id>`,
  no reload, dialog shows the goal. Not exercised on the other 10 edit routes (same mechanism).
