/**
 * Static-export (Tauri) builds need at least one param for every `[id]` route.
 * The export emits a single `_placeholder_` page; `useEditParam` then reads the
 * real id from the URL on the client. On the web build `dynamicParams` stays
 * enabled, so real ids still resolve on demand and behavior is unchanged.
 */
export const EDIT_PLACEHOLDER_ID = "_placeholder_";

export function editStaticParams(): { id: string }[] {
  return [{ id: EDIT_PLACEHOLDER_ID }];
}
