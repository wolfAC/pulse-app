'use client'
import { useParams } from "next/navigation";

/**
 * Static exports (Tauri/Electron) serve _placeholder_.txt RSC payloads for all dynamic
 * edit routes, which causes useParams() to return { id: '_placeholder_' }.
 * This hook falls back to window.location.pathname to get the real ID.
 */
export function useEditParam(): string | undefined {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  if (id && id !== "_placeholder_") {
    return id;
  }
  if (typeof window !== "undefined") {
    // Only extract from URL when we're actually on an edit route.
    // On the first render after router.push, window.location.pathname may still
    // point to the previous page (e.g. /goals), causing the wrong segment to be
    // returned as the ID.
    const match = window.location.pathname.match(/\/edit\/([^/]+)$/);
    if (match && match[1] !== "_placeholder_") {
      return match[1];
    }
  }
  return undefined;
}
