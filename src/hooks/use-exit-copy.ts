"use client";

import { useCallback, useRef } from "react";

/**
 * Lets a pop-up close with its animation when it is taken away while still open: by Back, by a button that closes it
 * directly, or by a page change. React removes it at once then, so a lifeless copy plays the closing in its place.
 */
export function useExitCopy() {
  const copies = useRef<HTMLElement[]>([]);

  return useCallback((node: HTMLElement | null) => {
    if (!node) return;
    // Strict Mode takes the ref away and gives it back at once: that was no closing.
    copies.current.forEach((c) => c.remove());
    copies.current = [];
    // Taken now: by the time of closing React has already removed it.
    const dim = node.previousElementSibling;
    return () => {
      if (node.dataset.state !== "open" || !node.isConnected) return;
      copies.current = [dim?.classList.contains("plate-dim") ? dim : null, node].flatMap((source) => {
        if (!(source instanceof HTMLElement)) return [];
        const copy = source.cloneNode(true) as HTMLElement;
        for (const el of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
          for (const name of ["id", "name", "role", "data-cy", "aria-labelledby", "aria-describedby", "autofocus"]) el.removeAttribute(name);
        }
        copy.dataset.state = "closed";
        copy.inert = true;
        copy.setAttribute("aria-hidden", "true");
        copy.style.pointerEvents = "none";
        document.body.append(copy);
        // A copy starts scrolled to the top; its parts stand where the reader left them.
        const from = source.querySelectorAll("*");
        copy.querySelectorAll("*").forEach((el, i) => { if (from[i].scrollTop) el.scrollTop = from[i].scrollTop; });
        void Promise.allSettled(copy.getAnimations().map((a) => a.finished)).then(() => copy.remove());
        return [copy];
      });
    };
  }, []);
}
