/**
 * Origins allowed to call the hosted `/api/*` routes cross-origin.
 * Single source of truth for `proxy.ts` and `src/lib/cors.ts`.
 *
 * - pulse://local            legacy Electron shell (removed in Phase 9)
 * - tauri://localhost        Tauri on macOS, Linux and iOS
 * - http(s)://tauri.localhost Tauri on Windows and Android
 */
export const ALLOWED_ORIGINS: ReadonlySet<string> = new Set([
  "pulse://local",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "http://localhost:3000",
  "http://localhost:3001",
]);

export const CORS_METHODS = "GET, POST, OPTIONS";
export const CORS_ALLOW_HEADERS = "Authorization, Content-Type";
export const CORS_MAX_AGE = "86400";
