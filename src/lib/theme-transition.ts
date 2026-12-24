import { flushSync } from "react-dom";

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Runs a theme change as one frame-perfect snapshot swap with a short cross-fade (View Transitions API),
 * instead of every element transitioning its colours separately. `flushSync` makes the new theme
 * land inside the transition. Falls back to an instant change only where the API is missing.
 * The reduced-motion setting is deliberately ignored: animation is always on. The fade itself is styled in app/globals.css (`::view-transition-*`).
 */
export function changeThemeAnimated(apply: () => void): void {
  const doc = document as ViewTransitionDocument;
  if (!doc.startViewTransition) {
    apply();
    return;
  }
  doc.startViewTransition(() => flushSync(apply));
}
