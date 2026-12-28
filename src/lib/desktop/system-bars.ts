let installed = false;

/**
 * Android only. The clock, battery and navigation icons are drawn over the page and follow the
 * phone's light/dark setting, but the app has its own theme (dark by default): on a light phone
 * they were black on a dark page. Tells the shell (PulseNative.setLightBars in MainActivity.kt)
 * whenever what is behind them turns light or dark. Safe to call repeatedly.
 */
export function installSystemBars(): void {
  if (installed || typeof window === "undefined" || !window.PulseNative?.setLightBars) return;
  installed = true;

  const { classList } = document.documentElement;
  let current: boolean | undefined;
  const sync = () => {
    // Until it opens, the splash covers the page, with colours of its own (app/layout.tsx).
    const underSplash = classList.contains("is-splash") && !classList.contains("is-revealing");
    const light = underSplash ? classList.contains("splash-light") : !classList.contains("dark");
    if (light === current) return;
    current = light;
    window.PulseNative?.setLightBars?.(light);
  };

  sync();
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
}
