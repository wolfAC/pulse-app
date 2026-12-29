"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { LastWords } from "@/components/ui/last-words";

const never = () => () => {};

/**
 * The line under the page's name in the header. With `title` it also stands in for the area's name ("Assistant
 * settings" inside Settings); the shell only offers that for the greeting on Home. On phones the line stands beside the
 * diagonal; `phoneOnly` leaves it out on desktop.
 */
export function PageTitle({ title, sub, phoneOnly }: { title?: string; sub: string; phoneOnly?: boolean }) {
  // The header's slot exists once React has taken over the server's HTML.
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const slot = hydrated ? document.getElementById("plate-hello") : null;
  const plate = hydrated ? document.getElementById("plate-lead") : null;
  if (!slot) return null;
  const name = !phoneOnly && createPortal(
    <p className={title ? "whitespace-nowrap [.plate-title:has(&)_h1]:sr-only" : "whitespace-nowrap"}>
      {title && (
        <b className="block text-[calc(2.25rem-1rem*var(--pk))] leading-tight font-bold tracking-[-0.045em] md:text-[2.25rem]" aria-hidden="true">
          {title}
        </b>
      )}
      <small className="block truncate max-md:hidden text-[0.875rem] text-muted-foreground">{sub}</small>
    </p>,
    slot,
  );
  return (
    <>
      {name}
      {/* On phones at the lower right of the plate, along the diagonal. */}
      {plate && createPortal(<p className="plate-note md:hidden"><LastWords>{sub}</LastWords></p>, plate)}
    </>
  );
}
