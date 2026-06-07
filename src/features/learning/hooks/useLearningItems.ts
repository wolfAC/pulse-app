import { typedDb } from "@/db/dexie";
import { useLiveQuery } from "dexie-react-hooks";

export function useLearningItems() {
  return useLiveQuery(
    () => typedDb.learningItems.where("deleted").equals(0).toArray(),
    [],
  );
}
