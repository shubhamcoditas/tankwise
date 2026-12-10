import { useQuery } from "@tanstack/react-query";
import { get, post } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Manifest, ManifestDetail, ManifestRow, Paged } from "./types";

export const useManifests = (filters: Filters) =>
  useListQuery(["manifests", filters], () => get<Paged<ManifestRow>>("/manifests", filters));

export const useManifest = (id: number) => useQuery({ queryKey: ["manifest", id], queryFn: () => get<ManifestDetail>(`/manifests/${id}`) });

export const useIssueManifest = (id: number) =>
  useInvalidatingMutation(() => post<Manifest>(`/manifests/${id}/issue`), [["manifests"], ["manifest", id], ["voyage"]]);

export const useVoidManifest = (id: number) =>
  useInvalidatingMutation(() => post<Manifest>(`/manifests/${id}/void`), [["manifests"], ["manifest", id], ["voyage"]]);
