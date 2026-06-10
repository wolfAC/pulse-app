import { useLiveQuery } from "dexie-react-hooks";
import { learningRepo } from "@/repositories/learningRepo";
import { LearningItem } from "../types";

export function useLearningItems() {
  return useLiveQuery(
    async () => await learningRepo.getAll(),
    [],
  ) as LearningItem[] | undefined;
}
