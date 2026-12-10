import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

export type SortOrder = "asc" | "desc";

/**
 * Paging, search, sort and filters for a list page, kept in the URL so a filtered list can be shared or reloaded.
 * `filterKeys` names the extra filters this page uses (for example ["status", "customerId"]).
 */
export function useListState<K extends string>(filterKeys: readonly K[], defaults: { pageSize?: number; sort?: string; order?: SortOrder } = {}) {
  const [params, setParams] = useSearchParams();

  const page = Number(params.get("page") ?? 1) || 1;
  const pageSize = Number(params.get("pageSize") ?? defaults.pageSize ?? 25) || 25;
  const q = params.get("q") ?? "";
  const sort = params.get("sort") ?? defaults.sort ?? "";
  const order = (params.get("order") as SortOrder | null) ?? defaults.order ?? "asc";

  const filters = useMemo(() => {
    const out = {} as Record<K, string>;
    for (const key of filterKeys) out[key] = params.get(key) ?? "";
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, filterKeys.join(",")]);

  const update = useCallback(
    (changes: Record<string, string | number | null | undefined>, resetPage = true) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === undefined || value === "") next.delete(key);
            else next.set(key, String(value));
          }
          if (resetPage && !("page" in changes)) next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const activeFilterCount = filterKeys.filter((k) => filters[k]).length + (q ? 1 : 0);

  return {
    page,
    pageSize,
    q,
    sort,
    order,
    filters,
    activeFilterCount,
    setPage: (p: number) => update({ page: p }, false),
    setPageSize: (s: number) => update({ pageSize: s }),
    setQ: (value: string) => update({ q: value }),
    setFilter: (key: K, value: string | null | undefined) => update({ [key]: value }),
    setSort: (field: string, dir: SortOrder | "none") => update(dir === "none" ? { sort: null, order: null } : { sort: field, order: dir }),
    clear: () => update(Object.fromEntries([...filterKeys, "q"].map((k) => [k, null]))),
    /** Everything to send to a list endpoint. */
    query: { page, pageSize, q, sort, order: sort ? order : undefined, ...filters },
  };
}
