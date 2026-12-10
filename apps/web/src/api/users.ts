import { get, patch, post } from "./client";
import { useInvalidatingMutation, useListQuery, type Filters } from "./hooks";
import type { Paged, Role, UserRow } from "./types";

export const useUsers = (filters: Filters) => useListQuery(["users", filters], () => get<Paged<UserRow>>("/users", filters));

export const useCreateUser = () =>
  useInvalidatingMutation((body: { email: string; name: string; role: Role; password: string }) => post<UserRow>("/users", body), [["users"]]);

export const useUpdateUser = () =>
  useInvalidatingMutation(
    ({ id, ...body }: { id: number; name?: string; role?: Role; active?: boolean; password?: string }) => patch<UserRow>(`/users/${id}`, body),
    [["users"]],
  );
