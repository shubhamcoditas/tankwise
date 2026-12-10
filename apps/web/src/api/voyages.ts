import { useQuery } from "@tanstack/react-query";
import { get, patch, post } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Paged, Voyage, VoyageDetail, VoyageRow, VoyageStatus } from "./types";

export const useVoyages = (filters: Filters) => useListQuery(["voyages", filters], () => get<Paged<VoyageRow>>("/voyages", filters));

export const useVoyage = (id: number) => useQuery({ queryKey: ["voyage", id], queryFn: () => get<VoyageDetail>(`/voyages/${id}`) });

export const useCreateVoyage = () =>
  useInvalidatingMutation(
    (body: { vesselId: string; startDate: string; endDate: string; notes?: string }) => post<Voyage>("/voyages", body),
    [["voyages"], ["vessel"]],
  );

export const useUpdateVoyage = (id: number) =>
  useInvalidatingMutation(
    (body: { status?: VoyageStatus; startDate?: string; endDate?: string; notes?: string | null }) => patch<Voyage>(`/voyages/${id}`, body),
    [["voyages"], ["voyage", id], ["dashboard"]],
  );
