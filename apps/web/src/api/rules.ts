import { useQuery } from "@tanstack/react-query";
import { get, put } from "./client";
import { useInvalidatingMutation } from "./hooks";
import type { AdjacencyRule, CleaningLevel, CompatibilityRule } from "./types";

export const useCompatibilityRules = () =>
  useQuery({ queryKey: ["rules", "compatibility"], queryFn: () => get<CompatibilityRule[]>("/rules/compatibility") });

export const useAdjacencyRules = () => useQuery({ queryKey: ["rules", "adjacency"], queryFn: () => get<AdjacencyRule[]>("/rules/adjacency") });

export const useUpdateCompatibilityRule = () =>
  useInvalidatingMutation(
    ({ previous, next, ...body }: { previous: string; next: string; allowed: boolean; cleaningLevel: CleaningLevel; cleaningCostUsd: number; cleaningHours: number }) =>
      put<CompatibilityRule>(`/rules/compatibility/${previous}/${next}`, body),
    [["rules"], ["product"]],
  );

export const useUpdateAdjacencyRule = () =>
  useInvalidatingMutation(
    ({ a, b, ...body }: { a: string; b: string; canBeAdjacent: boolean; reason: string }) => put<AdjacencyRule>(`/rules/adjacency/${a}/${b}`, body),
    [["rules"]],
  );
