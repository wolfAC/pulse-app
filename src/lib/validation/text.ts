/**
 * Normalizes text for search and duplicate detection.
 * Rules:
 * 1. Trim whitespace from start and end
 * 2. Convert to lowercase
 * 3. Remove special characters and non-alphanumeric characters
 * 4. Replace multiple spaces with a single space
 *
 * Example: " Learn TypeScript " -> "learntypescript"
 * Example: "LEARN TYPESCRIPT" -> "learntypescript"
 * Example: "Learn-TypeScript" -> "learntypescript"
 */
export function normalizeText(value: string): string {
  if (!value) return "";

  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "") // Remove all non-alphanumeric characters
}
