"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Open state of a picker sheet (date, time, option list), kept in the URL as `?picker=<key>` so the
 * sheet opens from a link, closes with Back, and survives a reload. The form underneath stays mounted
 * (only the query changes), so nothing typed is lost.
 *
 * `key` must be unique on the page (the field's `id` or `data-cy`). Without one the picker falls back
 * to plain local state.
 */
export function usePickerRoute(key?: string): [boolean, (open: boolean) => void] {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [localOpen, setLocalOpen] = useState(false);
  // True while the sheet's own history entry is the current one, so closing can go Back instead of leaving it behind.
  const pushed = useRef(false);
  const closing = useRef(false);

  const routed = !!key;
  const open = routed ? searchParams?.get("picker") === key : localOpen;

  useEffect(() => {
    if (!open) {
      closing.current = false;
      pushed.current = false;
    }
  }, [open]);

  const setOpen = useCallback(
    (next: boolean) => {
      if (!routed) {
        setLocalOpen(next);
        return;
      }
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      if (next) {
        if (params.get("picker") === key) return;
        params.set("picker", key as string);
        pushed.current = true;
        // The browser's own history, which Next syncs into `useSearchParams`. `router.push` would make the app
        // resolve the route again, and on an intercepted add page that renders the page a second time.
        window.history.pushState(null, "", `${pathname}?${params.toString()}`);
        return;
      }
      // One close per opening: a pick and the dialog's own dismiss can both ask for it.
      if (closing.current || params.get("picker") !== key) return;
      closing.current = true;
      if (pushed.current) {
        window.history.back();
      } else {
        params.delete("picker");
        const qs = params.toString();
        window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
      }
    },
    [routed, key, pathname, searchParams],
  );

  return [open, setOpen];
}
