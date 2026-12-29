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

  const { classList, dataset } = document.documentElement;
  let current = "";
  const sync = () => {
    // Until it opens, the splash covers the page, with colours of its own (app/layout.tsx).
    const underSplash = classList.contains("is-splash") && !classList.contains("is-revealing");
    const page = underSplash ? classList.contains("splash-light") : !classList.contains("dark");
    // Welcome, login and register have their own colour at each end (src/components/layout/cut-screen.tsx).
    const at = (end?: string) => (underSplash || !end ? page : end === "light");
    // On a phone the upper plate lies under the clock, light or dark whatever the page is (src/providers/theme.tsx).
    const top = at(dataset.barTop ?? (window.innerWidth < 768 ? dataset.top : undefined));
    const bottom = at(dataset.barBottom);
    if (`${top} ${bottom}` === current) return;
    current = `${top} ${bottom}`;
    window.PulseNative?.setLightBars?.(top, bottom);
  };

  sync();
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-bar-top", "data-bar-bottom", "data-top"],
  });
}
