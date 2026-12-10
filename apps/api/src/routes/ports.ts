import { and, asc, count, eq, gte, ilike, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { portCalls, ports, terminals, vessels, voyages } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { boolParam, idParam, parse } from "../lib/validate.js";

const portListQuery = listQuery.extend({ region: z.string().optional(), hasCleaningFacility: boolParam.optional() });
const patchBody = z.object({
  maxDraftM: z.number().positive().max(30).optional(),
  hasCleaningFacility: z.boolean().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

/** Port calls that have not happened yet, soonest first. */
export const upcomingPortCallSelect = {
  id: portCalls.id,
  voyageId: portCalls.voyageId,
  voyageNumber: voyages.voyageNumber,
  vesselId: vessels.id,
  vesselName: vessels.name,
  portId: ports.id,
  portName: ports.name,
  purpose: portCalls.purpose,
  eta: portCalls.eta,
};

export const portRoutes: FastifyPluginAsync = async (app) => {
  app.get("/ports", async (req) => {
    const q = parse(portListQuery, req.query);
    const filters: SQL[] = [];
    if (q.region) filters.push(eq(ports.region, q.region));
    if (q.hasCleaningFacility !== undefined) filters.push(eq(ports.hasCleaningFacility, q.hasCleaningFacility));
    if (q.q) filters.push(or(ilike(ports.name, `%${q.q}%`), ilike(ports.unlocode, `%${q.q}%`), ilike(ports.country, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;

    const rows = await app.db
      .select({
        port: ports,
        terminalCount: sql<number>`(SELECT COUNT(*)::int FROM terminals t WHERE t.port_id = "ports"."id")`,
        upcomingCalls: sql<number>`(SELECT COUNT(*)::int FROM port_calls pc WHERE pc.port_id = "ports"."id" AND pc.ata IS NULL AND pc.eta >= now())`,
      })
      .from(ports)
      .where(where)
      .orderBy(orderBy(q, { name: ports.name, unlocode: ports.unlocode, country: ports.country, region: ports.region, maxDraftM: ports.maxDraftM }, asc(ports.name)))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(ports).where(where)) as [{ total: number }];
    return { data: rows.map((r) => ({ ...r.port, terminalCount: r.terminalCount, upcomingCalls: r.upcomingCalls })), total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/ports/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    const [port] = await app.db.select().from(ports).where(eq(ports.id, id));
    if (!port) throw notFound(`Port ${id}`);
    const [terminalRows, upcoming, [stats]] = await Promise.all([
      app.db.select().from(terminals).where(eq(terminals.portId, id)).orderBy(asc(terminals.name)),
      app.db
        .select(upcomingPortCallSelect)
        .from(portCalls)
        .innerJoin(voyages, eq(voyages.id, portCalls.voyageId))
        .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
        .innerJoin(ports, eq(ports.id, portCalls.portId))
        .where(and(eq(portCalls.portId, id), gte(portCalls.eta, sql`now()`)))
        .orderBy(asc(portCalls.eta))
        .limit(20),
      app.db.execute<{ loadingOrders: number; dischargingOrders: number; callsLast12Months: number }>(sql`
        SELECT (SELECT COUNT(*)::int FROM cargo_orders WHERE load_port_id = ${id} AND status IN ('open', 'planned')) AS "loadingOrders",
               (SELECT COUNT(*)::int FROM cargo_orders WHERE discharge_port_id = ${id} AND status IN ('open', 'planned', 'loaded')) AS "dischargingOrders",
               (SELECT COUNT(*)::int FROM port_calls WHERE port_id = ${id} AND ata >= now() - interval '12 months') AS "callsLast12Months"`),
    ]);
    return { ...port, terminals: terminalRows, upcomingPortCalls: upcoming, stats };
  });

  app.patch("/ports/:id", async (req) => {
    requireRole(req, "operations");
    const { id } = parse(idParam, req.params);
    const body = parse(patchBody, req.body);
    const [updated] = await app.db.update(ports).set(body).where(eq(ports.id, id)).returning();
    if (!updated) throw notFound(`Port ${id}`);
    await logActivity(app.db, { userId: req.user.id, entityType: "port", entityId: id, action: "updated", summary: `Updated port ${updated.name}` });
    return updated;
  });
};
