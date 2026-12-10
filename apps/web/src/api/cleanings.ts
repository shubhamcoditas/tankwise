import { get } from "./client";
import { useListQuery, type Filters } from "./hooks";
import type { Cleaning, Paged } from "./types";

export const useCleanings = (filters: Filters) => useListQuery(["cleanings", filters], () => get<Paged<Cleaning>>("/cleanings", filters));
