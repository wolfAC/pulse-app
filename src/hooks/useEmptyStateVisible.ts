"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";

// Tracks which EmptyStates (that carry their own action button) are actually
// on screen. The add FAB reads this and hides itself so the screen never shows
// two "add" buttons. Tab panels live side by side in a carousel, so an empty
// state in an off-screen tab must not count; IntersectionObserver handles that.
const visible = new Set<Element>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** True while any EmptyState with an action is visible on screen. */
export function useEmptyStateVisible(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => visible.size > 0,
    () => false,
  );
}

/** Registers `ref`'s element while it is on screen. Used by EmptyState. */
export function useRegisterEmptyState(ref: RefObject<Element | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const had = visible.has(el);
        if (entry.isIntersecting) visible.add(el);
        else visible.delete(el);
        if (had !== visible.has(el)) emit();
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (visible.delete(el)) emit();
    };
  }, [ref, enabled]);
}
