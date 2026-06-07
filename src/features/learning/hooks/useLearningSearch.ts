import { useMemo } from "react";
import { LearningItem } from "@/features/learning/types";
import { search } from "fast-fuzzy";

export function useLearningSearch(items: LearningItem[] | undefined, query: string) {
  return useMemo(() => {
    if (!items) return [];
    if (!query) return items;

    return search(items, {
      keys: [
        { key: "title", priority: 1 },
        { key: "tags", priority: 2 },
        { key: "platform", priority: 3 },
        { key: "author", priority: 3 },
        { key: "source", priority: 3 },
      ],
      threshold: 0.3,
    });
  }, [items, query]);
}
