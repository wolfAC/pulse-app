"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const never = () => () => {};

/**
 * The line under the page's name in the header. With `title` it also stands in for the area's name ("Assistant
 * settings" inside Settings); the shell only offers that for the greeting on Home.
 */
export function PageTitle({ title, sub }: { title?: string; sub: string }) {
  // The header's slot exists once React has taken over the server's HTML.
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const slot = hydrated ? document.getElementById("plate-hello") : null;
  if (!slot) return null;
  return createPortal(
    <p className={title ? "whitespace-nowrap [.plate-title:has(&)_h1]:sr-only" : "whitespace-nowrap"}>
      {title && (
        <b className="block text-[calc(2.25rem-1rem*var(--pk))] leading-tight font-bold tracking-[-0.045em] md:text-[2.25rem]" aria-hidden="true">
          {title}
        </b>
      )}
      <small className="block truncate text-[0.875rem] text-muted-foreground opacity-[calc(1-var(--pk)*4)] md:opacity-100">{sub}</small>
    </p>,
    slot,
  );
}
