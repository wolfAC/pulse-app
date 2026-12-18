import { EDIT_PLACEHOLDER_ID } from "@/lib/static-params";
import { isTauriRuntime } from "./tauri-bridge";

/**
 * The static export (Tauri) only contains `/<feature>/edit/_placeholder_`, not one
 * page per record id. When the app navigates to `/habits/edit/<id>` Next's client
 * router asks for `/habits/edit/<id>.txt`; that file does not exist, so Next gives
 * up and does a full page load (the app visibly reloads).
 *
 * Serving the placeholder payload for any id keeps the navigation client-side. The
 * address bar keeps the real id, and `useEditParam` reads it from the URL (the
 * payload's own `id` param is always `_placeholder_`). The legacy Electron shell
 * did the same in its protocol handler.
 */

// `/edit/<id>` (or `/pay/`, `/post/`, `/link/`, `/origin/`, `/schedule/`, `/split/`) followed by a file extension, a segment path, or the end of the path.
const EDIT_ID_IN_PATH = /(\/(?:edit|pay|post|link|origin|schedule|split)\/)(?!_placeholder_(?:[/.]|$))[^/?#.]+(?=[/.]|$)/;

/** Returns the URL pointing at the placeholder page, or null when it needs no rewrite. */
export function toPlaceholderEditUrl(rawUrl: string, origin: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || !EDIT_ID_IN_PATH.test(url.pathname)) return null;
  url.pathname = url.pathname.replace(EDIT_ID_IN_PATH, `$1${EDIT_PLACEHOLDER_ID}`);
  return url.toString();
}

let installed = false;

/** Tauri only. Safe to call repeatedly. */
export function installStaticEditRoutes(): void {
  if (installed || !isTauriRuntime()) return;
  installed = true;

  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const raw = input instanceof Request ? input.url : String(input);
    const rewritten = toPlaceholderEditUrl(raw, window.location.origin);
    if (!rewritten) return original(input, init);
    return original(input instanceof Request ? new Request(rewritten, input) : rewritten, init);
  };
}
