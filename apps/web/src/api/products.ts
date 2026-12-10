import { useQuery } from "@tanstack/react-query";
import { get } from "./client";
import { useListQuery, type Filters } from "./hooks";
import type { Paged, Product, ProductDetail } from "./types";

export const useProducts = (filters: Filters) => useListQuery(["products", filters], () => get<Paged<Product>>("/products", filters));

/** Every product, for pickers. */
export const useAllProducts = () =>
  useQuery({ queryKey: ["products", "all"], queryFn: () => get<Paged<Product>>("/products", { pageSize: 200, sort: "name" }), staleTime: 5 * 60_000 });

export const useProduct = (id: number) => useQuery({ queryKey: ["product", id], queryFn: () => get<ProductDetail>(`/products/${id}`) });
