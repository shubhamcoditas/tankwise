import { useQuery } from "@tanstack/react-query";
import { get } from "./client";
import type { Activity, Dashboard, Paged, ReferenceData } from "./types";

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: () => get<Dashboard>("/dashboard") });

/** Coatings, categories, regions and segments. Rarely changes, so it is cached for the session. */
export const useReference = () =>
  useQuery({ queryKey: ["reference"], queryFn: () => get<ReferenceData>("/reference"), staleTime: Infinity });

export const useActivity = (entityType: string, entityId: string | number) =>
  useQuery({
    queryKey: ["activity", entityType, String(entityId)],
    queryFn: () => get<Paged<Activity>>("/activity", { entityType, entityId: String(entityId), pageSize: 50 }),
  });
