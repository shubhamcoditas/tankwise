import { get } from "./client";
import { useListQuery, type Filters } from "./hooks";
import type { CleaningList } from "./types";

export const useCleanings = (filters: Filters) => useListQuery(["cleanings", filters], () => get<CleaningList>("/cleanings", filters));
