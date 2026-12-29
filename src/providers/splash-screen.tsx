"use client";

import { useEffect, useRef } from "react";
import {
  LOGO_LOWER,
  LOGO_UPPER,
  LOGO_WORD,
  LOGO_WORD_VIEWBOX,
} from "@/components/ui/zenso-logo";
import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";

// Follows the CSS timeline in app/globals.css: the logo is built after 1200ms, then its
// halves part and lock again every 1100ms. The screen opens on a lock.
const BUILT_MS = 1200;
const BEAT_MS = 1100;
const OPEN_MS = 1000;
/** Opens after this long whatever is there. */
const GIVE_UP_MS = 9000;

/** The page is empty until the session is known and the first screen has loaded: the app itself, or a page with a title. */
const hasScreen = () => document.querySelector("#app-content, h1") !== null;

/**
 * Branded launch screen for the Tauri shells (desktop + mobile). The two halves of the
 * Zenso logo slide in and lock, the name follows, and once there is a screen to show the splash
 * opens along the logo's Z-shaped cut. Navy in the dark theme, light in the light
 * theme. The native Android splash already shows the logo (system day/night), so there it
 * starts locked and the hand-off has no jump.
 * Renders nothing in the browser/PWA.
 */
export function SplashScreen() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !isTauriRuntime()) return;

    const html = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;

    html.classList.add("is-splash");

    const teardown = () => {
      root.hidden = true;
      html.classList.remove("is-splash", "is-revealing", "splash-light", "splash-native");
    };
    const reveal = () => {
      html.classList.add("is-revealing");
      timer = setTimeout(teardown, OPEN_MS);
    };

    const openOnLock = () => {
      // The logo has been animating since the first paint, before React started.
      const running = root.getAnimations({ subtree: true })[0]?.currentTime;
      const elapsed = Number(running ?? performance.now());
      let at = BUILT_MS;
      while (at < elapsed) at += BEAT_MS;
      timer = setTimeout(() => (hasScreen() || at > GIVE_UP_MS ? reveal() : openOnLock()), at - elapsed);
    };

    // The first frames after hydration have painted.
    raf = requestAnimationFrame(() => requestAnimationFrame(openOnLock));

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      teardown();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden
      data-cy="splash-plate"
      className="splash-root pointer-events-none fixed inset-0 z-9999 overflow-hidden"
    >
      <div className="splash-plate splash-lower absolute inset-0">
        <svg viewBox="0 0 120 120" className="splash-mark">
          <path d={LOGO_LOWER} fill="var(--splash-accent)" />
        </svg>
        <svg viewBox={LOGO_WORD_VIEWBOX} className="splash-word">
          <path d={LOGO_WORD} fill="var(--splash-word)" />
        </svg>
      </div>
      <div className="splash-plate splash-upper absolute inset-0">
        <svg viewBox="0 0 120 120" className="splash-mark">
          <path d={LOGO_UPPER} fill="var(--splash-mark)" />
        </svg>
      </div>
    </div>
  );
}
