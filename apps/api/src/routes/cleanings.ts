import { and, count, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { ports, tankCleanings, tanks, vessels } from "../db/schema.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { isoDate, parse } from "../lib/validate.js";

const cleaningListQuery = listQuery.extend({
  vesselId: z.string().optional(),
  tankId: z.string().optional(),
  level: z.enum(["none", "light", "standard", "full"]).optional(),
  status: z.enum(["scheduled", "completed", "failed"]).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export const cleaningRoutes: FastifyPluginAsync = async (app) => {
  app.get("/cleanings", async (req) => {
    const q = parse(cleaningListQuery, req.query);
    const filters: SQL[] = [];
    if (q.vesselId) filters.push(eq(tanks.vesselId, q.vesselId));
    if (q.tankId) filters.push(eq(tankCleanings.tankId, q.tankId));
    if (q.level) filters.push(eq(tankCleanings.level, q.level));
    if (q.status) filters.push(eq(tankCleanings.status, q.status));
    if (q.from) filters.push(gte(tankCleanings.performedAt, new Date(q.from)));
    if (q.to) filters.push(lte(tankCleanings.performedAt, new Date(`${q.to}T23:59:59Z`)));
    const where = filters.length ? and(...filters) : undefined;

    const rows = await app.db
      .select({
        id: tankCleanings.id,
        tankId: tankCleanings.tankId,
        tankCode: tanks.code,
        vesselId: vessels.id,
        vesselName: vessels.name,
        voyageId: tankCleanings.voyageId,
        portName: ports.name,
        fromCategory: tankCleanings.fromCategory,
        toCategory: tankCleanings.toCategory,
        level: tankCleanings.level,
        costUsd: tankCleanings.costUsd,
        hours: tankCleanings.hours,
        status: tankCleanings.status,
        performedAt: tankCleanings.performedAt,
        surveyor: tankCleanings.surveyor,
        notes: tankCleanings.notes,
      })
      .from(tankCleanings)
      .innerJoin(tanks, eq(tanks.id, tankCleanings.tankId))
      .innerJoin(vessels, eq(vessels.id, tanks.vesselId))
      .leftJoin(ports, eq(ports.id, tankCleanings.portId))
      .where(where)
      .orderBy(orderBy(q, { performedAt: tankCleanings.performedAt, costUsd: tankCleanings.costUsd, hours: tankCleanings.hours, level: tankCleanings.level }, desc(tankCleanings.performedAt)))
      .limit(q.pageSize)
      .offset(offset(q));
    const [totals] = await app.db
      .select({ total: count(), costUsd: sql<number>`COALESCE(SUM(${tankCleanings.costUsd}), 0)::int`, hours: sql<number>`COALESCE(SUM(${tankCleanings.hours}), 0)::int` })
      .from(tankCleanings)
      .innerJoin(tanks, eq(tanks.id, tankCleanings.tankId))
      .where(where);
    return { data: rows, total: totals!.total, page: q.page, pageSize: q.pageSize, totals: { costUsd: totals!.costUsd, hours: totals!.hours } };
  });
};
