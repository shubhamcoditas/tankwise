import { useQuery } from "@tanstack/react-query";
import { get, patch, post } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { CargoOrder, OrderDetail, OrderInput, OrderRow, Paged } from "./types";

export const useOrders = (filters: Filters, enabled = true) =>
  useListQuery(["orders", filters], () => get<Paged<OrderRow>>("/orders", filters), enabled);

export const useOrder = (id: number) => useQuery({ queryKey: ["order", id], queryFn: () => get<OrderDetail>(`/orders/${id}`) });

export const useCreateOrder = () => useInvalidatingMutation((body: OrderInput) => post<CargoOrder>("/orders", body), [["orders"], ["dashboard"]]);

export const useUpdateOrder = (id: number) =>
  useInvalidatingMutation((body: Partial<OrderInput>) => patch<CargoOrder>(`/orders/${id}`, body), [["orders"], ["order", id]]);

export const useCancelOrder = (id: number) =>
  useInvalidatingMutation((reason: string) => post<CargoOrder>(`/orders/${id}/cancel`, { reason }), [["orders"], ["order", id], ["dashboard"]]);
