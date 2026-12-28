import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { cutAway } from "@/lib/cut-transition";

const KEY = "registerStep";

const stepIn = (state: unknown): number => (state as Record<string, number> | null)?.[KEY] ?? 0;

/**
 * Position in register. Every question after the first gets a browser history entry, so Back and the phone's back
 * gesture return to the one before it, instead of leaving with everything that was filled in.
 */
export function useStepHistory() {
  const pathname = usePathname();
  const [at, setAt] = useState(0);
  const started = useRef(false);
  const leaving = useRef(false);

  const onPop = useEffectEvent((event: PopStateEvent) => {
    if (leaving.current) return;
    const to = stepIn(event.state);
    if (window.location.pathname !== pathname) {
      // Back on the first question: the page itself is about to change.
      cutAway("back");
    } else if (to > at) {
      // The browser's Forward would skip the check of the question on screen.
      window.history.go(at - to);
    } else if (to < at) {
      cutAway("back");
      setAt(to);
    }
  });

  useEffect(() => {
    // After a reload the answers are gone, so start again from the first question's own entry.
    if (!started.current) {
      started.current = true;
      const left = stepIn(window.history.state);
      if (left) window.history.go(-left);
    }
    const listen = (event: PopStateEvent) => onPop(event);
    window.addEventListener("popstate", listen);
    return () => window.removeEventListener("popstate", listen);
  }, []);

  const next = () => {
    cutAway();
    window.history.pushState({ [KEY]: at + 1 }, "");
    setAt(at + 1);
  };

  /** Returns to the first question's entry without showing it, so leaving from there leaves none of them behind. */
  const rewind = async () => {
    leaving.current = true;
    if (!at) return;
    const arrived = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    window.history.go(-at);
    await Promise.race([arrived, new Promise((resolve) => setTimeout(resolve, 1000))]);
  };

  return { at, next, back: () => window.history.back(), rewind };
}
