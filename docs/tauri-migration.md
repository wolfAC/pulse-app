# Tauri 2 migration

Tracks the move from Electron (`../electron-app-generator`) and the Android TWA to Tauri 2
(desktop + Android + iOS). The hosted Vercel API stays; the Tauri app is a static frontend.

## Phase 0 - decisions

| Item | Decision |
| --- | --- |
| Bundle id | `com.pulse.app` (same as Electron/TWA, keeps the Play listing) |
| App name | Pulse |
| URL scheme | `pulse://` (deep links) |
| Window | 1400x900, min 1000x700 |
| Frontend | static export (`out/`) built with `NEXT_PUBLIC_TARGET=tauri` |
| API | existing hosted Vercel `/api/*` routes via `API_BASE` |
| Google sign-in | system browser + PKCE + `127.0.0.1` loopback (reuse `auth-electron.ts` design) |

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
