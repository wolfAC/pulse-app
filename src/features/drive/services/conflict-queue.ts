/**
 * The conflict to show after `current` has been resolved, or undefined when it was the last one.
 *
 * Resolved conflicts stay in the list (the dialog's "N of M" counts them), so this steps by position.
 * Choosing "the first conflict that isn't `current`" bounces between the first two forever.
 */
export function nextConflict<T>(conflicts: readonly T[], current: T): T | undefined {
  const index = conflicts.indexOf(current);
  return index === -1 ? undefined : conflicts[index + 1];
}
