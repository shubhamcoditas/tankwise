import { useQuery } from "@tanstack/react-query";
import { get, patch, post } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Customer, CustomerDetail, CustomerInput, CustomerRow, Paged } from "./types";

export const useCustomers = (filters: Filters) =>
  useListQuery(["customers", filters], () => get<Paged<CustomerRow>>("/customers", filters));

/** Every customer, for pickers. */
export const useAllCustomers = () =>
  useQuery({
    queryKey: ["customers", "all"],
    queryFn: () => get<Paged<CustomerRow>>("/customers", { pageSize: 200, sort: "name" }),
    staleTime: 5 * 60_000,
  });

export const useCustomer = (id: number) => useQuery({ queryKey: ["customer", id], queryFn: () => get<CustomerDetail>(`/customers/${id}`) });

export const useCreateCustomer = () => useInvalidatingMutation((body: CustomerInput) => post<Customer>("/customers", body), [["customers"]]);

export const useUpdateCustomer = (id: number) =>
  useInvalidatingMutation((body: Partial<CustomerInput>) => patch<Customer>(`/customers/${id}`, body), [["customers"], ["customer", id]]);
