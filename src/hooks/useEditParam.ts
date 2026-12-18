'use client'
import { useParams, usePathname } from "next/navigation";

/**
 * Static exports (Tauri) only contain a `_placeholder_` page per edit route; the
 * payload for every record id is that placeholder (see
 * src/lib/desktop/static-edit-routes.ts), so useParams() returns
 * { id: '_placeholder_' } there. The real id is in the URL.
 *
 * Read it with usePathname() rather than window.location: the router updates
 * window.location only after the first render of a client-side navigation, so
 * reading it during render saw the previous page's URL, returned undefined, and
 * the edit dialog never rendered.
 */
export function useEditParam(): string | undefined {
  return useRouteId();
}

/** Same as `useEditParam`, for the sheet routes too (`/pay/<id>`, `/post/<id>`, `/link/<id>`, ...). */
export function useRouteId(): string | undefined {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const id = params?.id;
  if (id && id !== "_placeholder_") {
    return id;
  }
  const match = pathname?.match(/\/(?:edit|pay|post|link|origin|schedule|split)\/([^/]+)$/);
  if (match && match[1] !== "_placeholder_") {
    return match[1];
  }
  return undefined;
}
