import { useQuery } from "@tanstack/react-query";
import { get, patch } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Certificate, Inspection, Paged, Tank, TankDetail, TankWithCargo, VesselDetail, VesselRow, VoyageRow } from "./types";

export const useVessels = (filters: Filters) => useListQuery(["vessels", filters], () => get<Paged<VesselRow>>("/vessels", filters));

export const useVessel = (id: string) => useQuery({ queryKey: ["vessel", id], queryFn: () => get<VesselDetail>(`/vessels/${id}`) });

export const useVesselTanks = (id: string) =>
  useQuery({ queryKey: ["vessel", id, "tanks"], queryFn: () => get<TankWithCargo[]>(`/vessels/${id}/tanks`) });

export const useVesselVoyages = (id: string, filters: Filters) =>
  useListQuery(["vessel", id, "voyages", filters], () => get<Paged<VoyageRow>>(`/vessels/${id}/voyages`, filters));

export const useVesselCertificates = (id: string) =>
  useQuery({ queryKey: ["vessel", id, "certificates"], queryFn: () => get<Certificate[]>(`/vessels/${id}/certificates`) });

export const useVesselInspections = (id: string) =>
  useQuery({ queryKey: ["vessel", id, "inspections"], queryFn: () => get<Inspection[]>(`/vessels/${id}/inspections`) });

export const useTank = (id: string | null) =>
  useQuery({ queryKey: ["tank", id], queryFn: () => get<TankDetail>(`/tanks/${id}`), enabled: !!id });

export const useUpdateTank = (vesselId: string) =>
  useInvalidatingMutation(
    ({ id, ...body }: { id: string; inService: boolean; outOfServiceReason?: string }) => patch<Tank>(`/tanks/${id}`, body),
    [["vessel", vesselId], ["tank"], ["vessels"]],
  );
