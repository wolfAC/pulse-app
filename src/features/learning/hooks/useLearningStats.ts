import { typedDb } from "@/db/dexie";
import { learningRepo } from "@/repositories/learningRepo";
import { useLiveQuery } from "dexie-react-hooks";

export function useLearningStats() {
  // We use useLiveQuery on learningItems to trigger a re-fetch of stats when items change
  const items = useLiveQuery(() =>
    typedDb.learningItems.where("deleted").equals(0).toArray(),
  );

  // Since getStats() does the calculation based on the items, we can either call it in a useMemo
  // or just return the results of the repository call.
  // For simplicity and consistency with other modules, we'll let the component call the repo
  // or we can wrap it here.

  return {
    items,
    fetchStats: () => learningRepo.getStats(),
  };
}
