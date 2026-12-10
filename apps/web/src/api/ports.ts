import { useQuery } from "@tanstack/react-query";
import { get, patch } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Paged, Port, PortDetail, PortRow } from "./types";

export const usePorts = (filters: Filters) => useListQuery(["ports", filters], () => get<Paged<PortRow>>("/ports", filters));

/** Every port, for pickers. */
export const useAllPorts = () =>
  useQuery({ queryKey: ["ports", "all"], queryFn: () => get<Paged<PortRow>>("/ports", { pageSize: 200, sort: "name" }), staleTime: 5 * 60_000 });

export const usePort = (id: number) => useQuery({ queryKey: ["port", id], queryFn: () => get<PortDetail>(`/ports/${id}`) });

export const useUpdatePort = (id: number) =>
  useInvalidatingMutation(
    (body: { maxDraftM?: number; hasCleaningFacility?: boolean; notes?: string | null }) => patch<Port>(`/ports/${id}`, body),
    [["port", id], ["ports"]],
  );
