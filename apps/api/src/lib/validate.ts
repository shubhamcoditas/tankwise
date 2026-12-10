import { z } from "zod";
import { badRequest } from "./errors.js";

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    throw badRequest("Invalid request", z.flattenError(result.error));
  }
  return result.data;
}

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
export const boolParam = z.enum(["true", "false"]).transform((v) => v === "true");
export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const textIdParam = z.object({ id: z.string().min(1) });
