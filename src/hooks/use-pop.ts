"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useSyncExternalStore } from "react";

/**
 * Open state of a pop-up, kept in the URL as `?pop=<name>` or `?pop=<name>:<id>`: Back closes it and a reload keeps it.
 * Used like `useState`. One pop-up at a time: opening a second one takes the place of the first.
 *
 * To go from a pop-up to a page, use `router.replace(path)` without closing first: the page takes the pop-up's place in
 * the history. `afterPops` is for the rare case where the entry below has to change too (the menu).
 */
const PARAM = "pop";
const FLAG = "zensoPop";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** Pop-ups opened by a tap since the page loaded. Questions ("Delete?") only open for these, never from a link. */
const tapped = new Set<string>();
/** Closing goes back in the history, which takes a moment. What follows has to wait for it. */
let leaving: Promise<void> | null = null;

const current = () => new URLSearchParams(window.location.search).get(PARAM);
const nameOf = (pop: string) => pop.split(":", 1)[0];

function urlWith(pop: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (pop) params.set(PARAM, pop);
  else params.delete(PARAM);
  const query = params.toString();
  return window.location.pathname + (query ? `?${query}` : "");
}

/** Runs `next` at once, or when the pop-up that is closing has left the history. */
export function afterPops(next: () => void) {
  if (leaving) void leaving.then(next);
  else next();
}

function open(pop: string) {
  if (current() === pop) return;
  tapped.add(pop);
  // The browser's own history, which Next syncs into its router. `router.push` would resolve the route again.
  if (current()) window.history.replaceState(window.history.state, "", urlWith(pop));
  else window.history.pushState({ [FLAG]: true }, "", urlWith(pop));
  notify();
}

function close(name: string) {
  const pop = current();
  if (!pop || nameOf(pop) !== name || leaving) return notify();
  if (!window.history.state?.[FLAG]) {
    // Came in by its address: there is nothing of ours to go back to.
    window.history.replaceState(null, "", urlWith(null));
    return notify();
  }
  leaving = new Promise<void>((resolve) => {
    window.addEventListener("popstate", () => { leaving = null; resolve(); }, { once: true });
  });
  window.history.back();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

/** A pop-up about one thing: its id, or null. `tapOnly` keeps links from opening it (questions, forms that need a start value). */
export function usePop<T extends string = string>(name: string, { tapOnly = false } = {}): [T | null, (id: T | null) => void] {
  const pathname = usePathname();
  const id = useSyncExternalStore(
    subscribe,
    () => {
      const pop = current();
      return pop && nameOf(pop) === name && (!tapOnly || tapped.has(pop)) ? pop.slice(name.length + 1) : null;
    },
    () => null,
  );
  // A page change by the router moves the address without telling us.
  useEffect(notify, [pathname]);
  const set = useCallback((next: T | null) => afterPops(() => (next === null ? close(name) : open(next ? `${name}:${next}` : name))), [name]);
  return [id as T | null, set];
}

/** A pop-up that is only open or closed. */
export function usePopOpen(name: string, options?: { tapOnly?: boolean }): [boolean, (open: boolean) => void] {
  const [id, set] = usePop(name, options);
  return [id !== null, useCallback((next: boolean) => set(next ? "" : null), [set])];
}
