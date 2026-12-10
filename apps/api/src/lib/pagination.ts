import { asc, desc, type AnyColumn, type SQL } from "drizzle-orm";
import { z } from "zod";
import { badRequest } from "./errors.js";

export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  q: z.string().trim().optional(),
  sort: z.string().optional(),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type ListQuery = z.infer<typeof listQuery>;

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Turns `sort` and `order` into an ORDER BY, allowing only the columns listed. */
export function orderBy(q: ListQuery, columns: Record<string, AnyColumn | SQL>, fallback: SQL): SQL {
  if (!q.sort) return fallback;
  const col = columns[q.sort];
  if (!col) throw badRequest(`Cannot sort by "${q.sort}". Allowed: ${Object.keys(columns).join(", ")}`);
  return q.order === "desc" ? desc(col) : asc(col);
}

export const offset = (q: ListQuery) => (q.page - 1) * q.pageSize;
