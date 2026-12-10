import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

/** Filters for list endpoints. Empty values are dropped from the query string. */
export type Filters = Record<string, string | number | boolean | null | undefined | string[]>;

/** A list query that keeps the previous page on screen while the next one loads. */
export function useListQuery<T>(key: QueryKey, fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: key, queryFn: fn, placeholderData: keepPreviousData, enabled });
}

/** A mutation that refreshes the given query keys when it succeeds. */
export function useInvalidatingMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(invalidate.map((key) => qc.invalidateQueries({ queryKey: key }))),
  });
}
