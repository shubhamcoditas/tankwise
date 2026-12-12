import { and, asc, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { cargoOrders, manifests, portCalls, ports, products, tankCargoHistory, tanks, terminals, vessels, voyages } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { badRequest, notFound } from "../lib/errors.js";
import { cleaningTimeChargeUsd, netRevenueUsd } from "../lib/money.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { idParam, isoDate, parse } from "../lib/validate.js";
import { selectOrderRows } from "./orders.js";

const statusEnum = z.enum(["planned", "in_progress", "completed", "cancelled"]);

/** Columns for a voyage list row. Used by /voyages and /vessels/:id/voyages. */
export const voyageListSelect = {
  id: voyages.id,
  vesselId: voyages.vesselId,
  vesselName: vessels.name,
  voyageNumber: voyages.voyageNumber,
  status: voyages.status,
  startDate: voyages.startDate,
  endDate: voyages.endDate,
  notes: voyages.notes,
  portCallCount: sql<number>`(SELECT COUNT(*)::int FROM port_calls pc WHERE pc.voyage_id = "voyages"."id")`,
  orderCount: sql<number>`(SELECT COUNT(*)::int FROM cargo_orders o WHERE o.voyage_id = "voyages"."id" AND o.status <> 'cancelled')`,
  volumeM3: sql<number>`(SELECT COALESCE(SUM(o.volume_m3), 0)::int FROM cargo_orders o WHERE o.voyage_id = "voyages"."id" AND o.status <> 'cancelled')`,
  freightUsd: sql<number>`(SELECT COALESCE(SUM(o.volume_m3 * o.freight_rate_usd_per_m3), 0)::float FROM cargo_orders o WHERE o.voyage_id = "voyages"."id" AND o.status <> 'cancelled')`,
  route: sql<string[]>`COALESCE((SELECT array_agg(p.name ORDER BY pc.sequence) FROM port_calls pc JOIN ports p ON p.id = pc.port_id WHERE pc.voyage_id = "voyages"."id"), '{}')`,
};

const voyageListQuery = listQuery.extend({
  status: statusEnum.optional(),
  vesselId: z.string().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

const createBody = z
  .object({ vesselId: z.string().min(1), startDate: isoDate, endDate: isoDate, notes: z.string().max(2000).optional() })
  .refine((b) => b.endDate >= b.startDate, { message: "End date must be on or after the start date", path: ["endDate"] });

const patchBody = z.object({
  status: statusEnum.optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  notes: z.string().max(2000).nullable().optional(),
});

// Allowed status changes. A completed or cancelled voyage is final.
const NEXT_STATUS: Record<string, string[]> = {
  planned: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const voyageRoutes: FastifyPluginAsync = async (app) => {
  app.get("/voyages", async (req) => {
    const q = parse(voyageListQuery, req.query);
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(voyages.status, q.status));
    if (q.vesselId) filters.push(eq(voyages.vesselId, q.vesselId));
    if (q.from) filters.push(gte(voyages.endDate, q.from));
    if (q.to) filters.push(lte(voyages.startDate, q.to));
    if (q.q) filters.push(or(ilike(voyages.voyageNumber, `%${q.q}%`), ilike(vessels.name, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;

    const rows = await app.db
      .select(voyageListSelect)
      .from(voyages)
      .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
      .where(where)
      .orderBy(
        orderBy(
          q,
          { voyageNumber: voyages.voyageNumber, vesselName: vessels.name, startDate: voyages.startDate, endDate: voyages.endDate, status: voyages.status },
          desc(voyages.startDate),
        ),
      )
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db
      .select({ total: count() })
      .from(voyages)
      .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
      .where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/voyages/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    const [voyage] = await app.db.select().from(voyages).where(eq(voyages.id, id));
    if (!voyage) throw notFound(`Voyage ${id}`);

    const [[vessel], calls, orders, manifestRows, tankLoads] = await Promise.all([
      app.db.select().from(vessels).where(eq(vessels.id, voyage.vesselId)),
      app.db
        .select({ call: portCalls, portName: ports.name, unlocode: ports.unlocode, terminalName: terminals.name })
        .from(portCalls)
        .innerJoin(ports, eq(ports.id, portCalls.portId))
        .leftJoin(terminals, eq(terminals.id, portCalls.terminalId))
        .where(eq(portCalls.voyageId, id))
        .orderBy(asc(portCalls.sequence)),
      selectOrderRows(app.db).where(eq(cargoOrders.voyageId, id)).orderBy(asc(cargoOrders.reference)),
      app.db
        .select({
          id: manifests.id,
          reference: manifests.reference,
          status: manifests.status,
          issuedAt: manifests.issuedAt,
          portName: ports.name,
          lineCount: sql<number>`(SELECT COUNT(*)::int FROM manifest_lines l WHERE l.manifest_id = "manifests"."id")`,
          totalVolumeM3: sql<number>`(SELECT COALESCE(SUM(l.volume_m3), 0)::int FROM manifest_lines l WHERE l.manifest_id = "manifests"."id")`,
        })
        .from(manifests)
        .innerJoin(portCalls, eq(portCalls.id, manifests.portCallId))
        .innerJoin(ports, eq(ports.id, portCalls.portId))
        .where(eq(manifests.voyageId, id))
        .orderBy(asc(manifests.reference)),
      app.db
        .select({
          tankId: tankCargoHistory.tankId,
          tankCode: tanks.code,
          productName: products.name,
          categoryCode: tankCargoHistory.categoryCode,
          volumeM3: tankCargoHistory.volumeM3,
          cargoOrderId: tankCargoHistory.cargoOrderId,
        })
        .from(tankCargoHistory)
        .innerJoin(tanks, eq(tanks.id, tankCargoHistory.tankId))
        .innerJoin(products, eq(products.id, tankCargoHistory.productId))
        .where(eq(tankCargoHistory.voyageId, id))
        .orderBy(asc(tanks.row), asc(tanks.side)),
    ]);

    const [stats] = await app.db.execute<{ capacityM3: number; cleaningCostUsd: number; cleaningHours: number }>(sql`
      SELECT (SELECT COALESCE(SUM(capacity_m3), 0)::int FROM tanks WHERE vessel_id = ${voyage.vesselId} AND in_service) AS "capacityM3",
             (SELECT COALESCE(SUM(cost_usd), 0)::int FROM tank_cleanings WHERE voyage_id = ${id}) AS "cleaningCostUsd",
             (SELECT COALESCE(SUM(hours), 0)::int FROM tank_cleanings WHERE voyage_id = ${id}) AS "cleaningHours"`);
    const active = orders.filter((o) => o.status !== "cancelled");
    const volumeM3 = active.reduce((a, o) => a + o.volumeM3, 0);
    const loadedM3 = tankLoads.reduce((a, t) => a + t.volumeM3, 0);
    const freightUsd = active.reduce((a, o) => a + o.freightUsd, 0);
    return {
      ...voyage,
      vessel,
      portCalls: calls.map((c) => ({ ...c.call, portName: c.portName, unlocode: c.unlocode, terminalName: c.terminalName })),
      orders,
      manifests: manifestRows,
      tankLoads,
      stats: {
        volumeM3,
        freightUsd,
        cleaningCostUsd: stats!.cleaningCostUsd,
        cleaningHours: stats!.cleaningHours,
        cleaningTimeChargeUsd: cleaningTimeChargeUsd(stats!.cleaningHours),
        netRevenueUsd: netRevenueUsd(freightUsd, stats!.cleaningCostUsd, stats!.cleaningHours),
        utilisationPct: stats!.capacityM3 ? Math.round((loadedM3 / stats!.capacityM3) * 1000) / 10 : 0,
      },
    };
  });

  app.post("/voyages", async (req, reply) => {
    requireRole(req, "planner", "operations");
    const body = parse(createBody, req.body);
    const [vessel] = await app.db.select().from(vessels).where(eq(vessels.id, body.vesselId));
    if (!vessel) throw badRequest(`Vessel ${body.vesselId} does not exist`);
    if (vessel.status !== "active") throw badRequest(`${vessel.name} is ${vessel.status.replace("_", " ")} and cannot sail`);

    const year = body.startDate.slice(0, 4);
    const [{ n }] = (await app.db
      .select({ n: count() })
      .from(voyages)
      .where(and(eq(voyages.vesselId, vessel.id), ilike(voyages.voyageNumber, `${vessel.id}-${year}-%`)))) as [{ n: number }];
    const [created] = await app.db
      .insert(voyages)
      .values({ vesselId: vessel.id, voyageNumber: `${vessel.id}-${year}-${String(n + 1).padStart(2, "0")}`, startDate: body.startDate, endDate: body.endDate, notes: body.notes })
      .returning();
    await logActivity(app.db, { userId: req.user.id, entityType: "voyage", entityId: created!.id, action: "created", summary: `Created voyage ${created!.voyageNumber}` });
    return reply.status(201).send(created);
  });

  app.patch("/voyages/:id", async (req) => {
    requireRole(req, "planner", "operations");
    const { id } = parse(idParam, req.params);
    const body = parse(patchBody, req.body);
    const [current] = await app.db.select().from(voyages).where(eq(voyages.id, id));
    if (!current) throw notFound(`Voyage ${id}`);
    if (body.status && body.status !== current.status && !NEXT_STATUS[current.status]!.includes(body.status)) {
      throw badRequest(`A ${current.status.replace("_", " ")} voyage cannot become ${body.status.replace("_", " ")}`);
    }
    const start = body.startDate ?? current.startDate;
    const end = body.endDate ?? current.endDate;
    if (end < start) throw badRequest("End date must be on or after the start date");

    const [updated] = await app.db.transaction(async (tx) => {
      // The voyage's orders follow its status: delivered when it completes, back to open when it is cancelled.
      if (body.status === "completed" && current.status !== "completed") {
        await tx.update(cargoOrders).set({ status: "delivered", updatedAt: new Date() }).where(and(eq(cargoOrders.voyageId, id), eq(cargoOrders.status, "loaded")));
      }
      if (body.status === "cancelled" && current.status !== "cancelled") {
        await tx
          .update(cargoOrders)
          .set({ status: "open", voyageId: null, updatedAt: new Date() })
          .where(and(eq(cargoOrders.voyageId, id), or(eq(cargoOrders.status, "planned"), eq(cargoOrders.status, "loaded"))));
      }
      return tx.update(voyages).set(body).where(eq(voyages.id, id)).returning();
    });
    if (body.status && body.status !== current.status) {
      await logActivity(app.db, {
        userId: req.user.id,
        entityType: "voyage",
        entityId: id,
        action: "status_changed",
        summary: `Voyage ${current.voyageNumber} is now ${body.status.replace("_", " ")}`,
      });
    }
    return updated;
  });
};
