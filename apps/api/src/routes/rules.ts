import { and, asc, eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { adjacencyRules, compatibilityRules } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { badRequest, notFound } from "../lib/errors.js";
import { parse } from "../lib/validate.js";

const compatBody = z
  .object({
    allowed: z.boolean(),
    cleaningLevel: z.enum(["none", "light", "standard", "full"]),
    cleaningCostUsd: z.number().int().min(0).max(1_000_000),
    cleaningHours: z.number().int().min(0).max(500),
  })
  .refine((b) => b.cleaningLevel !== "none" || (b.cleaningCostUsd === 0 && b.cleaningHours === 0), {
    message: "A rule with no cleaning must have zero cost and hours",
  });

const adjBody = z.object({ canBeAdjacent: z.boolean(), reason: z.string().trim().min(3).max(500) });
const pairParams = z.object({ a: z.string().min(1), b: z.string().min(1) });

export const ruleRoutes: FastifyPluginAsync = async (app) => {
  app.get("/rules/compatibility", async () =>
    app.db.select().from(compatibilityRules).orderBy(asc(compatibilityRules.previousCategory), asc(compatibilityRules.nextCategory)),
  );

  app.put("/rules/compatibility/:previous/:next", async (req) => {
    requireRole(req);
    const { previous, next } = parse(z.object({ previous: z.string(), next: z.string() }), req.params);
    const body = parse(compatBody, req.body);
    const [updated] = await app.db
      .update(compatibilityRules)
      .set({ ...body, updatedAt: new Date() })
      .where(and(eq(compatibilityRules.previousCategory, previous), eq(compatibilityRules.nextCategory, next)))
      .returning();
    if (!updated) throw notFound(`Rule ${previous} → ${next}`);
    await logActivity(app.db, {
      userId: req.user.id,
      entityType: "compatibility_rule",
      entityId: `${previous}>${next}`,
      action: "updated",
      summary: `Changed the ${previous} → ${next} rule: ${body.allowed ? `${body.cleaningLevel} cleaning, $${body.cleaningCostUsd}, ${body.cleaningHours} h` : "not allowed"}`,
    });
    return updated;
  });

  app.get("/rules/adjacency", async () => app.db.select().from(adjacencyRules).orderBy(asc(adjacencyRules.categoryA), asc(adjacencyRules.categoryB)));

  app.put("/rules/adjacency/:a/:b", async (req) => {
    requireRole(req);
    const params = parse(pairParams, req.params);
    // Pairs are stored once, alphabetically.
    const [a, b] = [params.a, params.b].sort() as [string, string];
    const body = parse(adjBody, req.body);
    if (a === b && !body.canBeAdjacent) throw badRequest("A category can always sit next to itself");
    const [updated] = await app.db
      .update(adjacencyRules)
      .set({ ...body, updatedAt: new Date() })
      .where(and(eq(adjacencyRules.categoryA, a), eq(adjacencyRules.categoryB, b)))
      .returning();
    if (!updated) throw notFound(`Adjacency rule ${a} / ${b}`);
    await logActivity(app.db, {
      userId: req.user.id,
      entityType: "adjacency_rule",
      entityId: `${a}|${b}`,
      action: "updated",
      summary: `${a} and ${b} ${body.canBeAdjacent ? "may now" : "may no longer"} sit side by side`,
    });
    return updated;
  });
};
