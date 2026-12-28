"use client";

import { useEffect, useRef } from "react";
import { isTauriRuntime } from "@/lib/desktop/tauri-bridge";

// Timings mirror the Ninto app splash: hold at least 1260ms, then wait for the
// next pulse beat (840ms loop) before opening the reveal; the reveal and its
// teardown take 1280ms.
const MIN_HOLD_MS = 1260;
const BEAT_MS = 840;
const REVEAL_MS = 1280;

/**
 * Branded launch screen for the Tauri shells (desktop + mobile). A plate (navy in the dark theme, light in the light theme)
 * holds the Zenbu "z" while its three parts pulse in turn; once the app has
 * rendered, the z's silhouette opens as a hole that grows to uncover the UI.
 * Matches the native Android splash (system day/night) so the hand-off has no flash.
 * Renders nothing in the browser/PWA.
 */
export function SplashScreen() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !isTauriRuntime()) return;

    const html = document.documentElement;
    const startedAt = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;

    html.classList.add("is-splash");

    const teardown = () => {
      root.hidden = true;
      html.classList.remove("is-splash", "is-revealing", "splash-light");
    };
    const reveal = () => {
      html.classList.add("is-revealing");
      root.querySelector("[data-splash-blur]")?.classList.add("splash-focus");
      root.querySelector("[data-splash-plate]")?.classList.add("splash-hole");
      root.querySelector("[data-splash-mark]")?.classList.add("splash-mark-out");
      timer = setTimeout(teardown, REVEAL_MS);
    };

    // App is ready once the first frames after hydration have painted.
    raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const elapsed = performance.now() - startedAt;
        let at = MIN_HOLD_MS;
        while (at <= elapsed) at += BEAT_MS;
        timer = setTimeout(reveal, at - elapsed);
      }),
    );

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
      className="splash-root pointer-events-none fixed inset-0 z-9999"
    >
      <div data-splash-blur className="splash-blur absolute inset-0" />
      <div
        data-splash-plate
        className="splash-plate absolute inset-0 flex items-center justify-center"
      >
        <div data-splash-mark>
          {/* Same size as the 288dp native splash icon (ic_launcher_foreground.xml). */}
          <svg viewBox="0 50 46 50" style={{ height: 58.7 }} className="w-auto">
            <path className="splash-part-a" d="M0 50H42V58.25L40.51 60H0Z" fill="var(--splash-fg)" />
            <path className="splash-part-b" d="M27.43 59.5H40.94L15 90H20V100H0V91.75Z" fill="var(--splash-fg)" />
            <path className="splash-part-c" d="M20 90H46L36 100H20Z" fill="#5B6BFF" />
          </svg>
        </div>
      </div>
    </div>
  );
}
