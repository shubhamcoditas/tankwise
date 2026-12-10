import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import {
  cargoOrders,
  inspections,
  ports,
  products,
  tankAdjacency,
  tankCargoHistory,
  tankCleanings,
  tanks,
  vesselCertificates,
  vessels,
  voyages,
} from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { badRequest, notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { parse, textIdParam } from "../lib/validate.js";
import { voyageListSelect } from "./voyages.js";

const vesselListQuery = listQuery.extend({ status: z.enum(["active", "drydock", "laid_up", "sold"]).optional() });

const tankStats = sql<{ tankCount: number; totalCapacityM3: number; tanksOutOfService: number }>`(
  SELECT json_build_object(
    'tankCount', COUNT(*)::int,
    'totalCapacityM3', COALESCE(SUM(t.capacity_m3), 0)::int,
    'tanksOutOfService', COUNT(*) FILTER (WHERE NOT t.in_service)::int
  ) FROM tanks t WHERE t.vessel_id = "vessels"."id"
)`;

const currentVoyage = sql<{ id: number; voyageNumber: string } | null>`(
  SELECT json_build_object('id', v.id, 'voyageNumber', v.voyage_number)
  FROM voyages v WHERE v.vessel_id = "vessels"."id" AND v.status = 'in_progress'
  ORDER BY v.start_date DESC LIMIT 1
)`;

export const vesselRoutes: FastifyPluginAsync = async (app) => {
  app.get("/vessels", async (req) => {
    const q = parse(vesselListQuery, req.query);
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(vessels.status, q.status));
    if (q.q) filters.push(or(ilike(vessels.name, `%${q.q}%`), ilike(vessels.id, `%${q.q}%`), ilike(vessels.imoNumber, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;

    const rows = await app.db
      .select({ vessel: vessels, homePortName: ports.name, stats: tankStats, currentVoyage })
      .from(vessels)
      .leftJoin(ports, eq(ports.id, vessels.homePortId))
      .where(where)
      .orderBy(orderBy(q, { id: sql`length("vessels"."id"), "vessels"."id"`, name: vessels.name, builtYear: vessels.builtYear, dwt: vessels.dwt, status: vessels.status }, sql`length("vessels"."id"), "vessels"."id"`))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(vessels).where(where)) as [{ total: number }];

    return {
      data: rows.map((r) => ({ ...r.vessel, ...r.stats, homePortName: r.homePortName, currentVoyage: r.currentVoyage })),
      total,
      page: q.page,
      pageSize: q.pageSize,
    };
  });

  app.get("/vessels/:id", async (req) => {
    const { id } = parse(textIdParam, req.params);
    const [row] = await app.db
      .select({ vessel: vessels, homePort: ports, currentVoyage })
      .from(vessels)
      .leftJoin(ports, eq(ports.id, vessels.homePortId))
      .where(eq(vessels.id, id));
    if (!row) throw notFound(`Vessel ${id}`);

    const [stats] = await app.db.execute<{
      tankCount: number;
      totalCapacityM3: number;
      availableCapacityM3: number;
      tanksOutOfService: number;
      heatedTanks: number;
    }>(sql`
      SELECT COUNT(*)::int AS "tankCount",
             COALESCE(SUM(capacity_m3), 0)::int AS "totalCapacityM3",
             COALESCE(SUM(capacity_m3) FILTER (WHERE in_service), 0)::int AS "availableCapacityM3",
             COUNT(*) FILTER (WHERE NOT in_service)::int AS "tanksOutOfService",
             COUNT(*) FILTER (WHERE heating_available)::int AS "heatedTanks"
      FROM tanks WHERE vessel_id = ${id}`);
    const [voyageStats] = await app.db.execute<{ voyagesCompleted: number; freightYtdUsd: number }>(sql`
      SELECT
        (SELECT COUNT(*)::int FROM voyages WHERE vessel_id = ${id} AND status = 'completed') AS "voyagesCompleted",
        (SELECT COALESCE(SUM(o.volume_m3 * o.freight_rate_usd_per_m3), 0)::float
           FROM cargo_orders o JOIN voyages v ON v.id = o.voyage_id
          WHERE v.vessel_id = ${id} AND o.status IN ('loaded', 'delivered')
            AND o.laycan_start >= date_trunc('year', now())) AS "freightYtdUsd"`);

    return { ...row.vessel, homePort: row.homePort, currentVoyage: row.currentVoyage, stats: { ...stats, ...voyageStats } };
  });

  app.get("/vessels/:id/tanks", async (req) => {
    const { id } = parse(textIdParam, req.params);
    await ensureVessel(app.db, id);
    const rows = await app.db
      .select({
        tank: tanks,
        adjacentTankIds: sql<string[]>`COALESCE((SELECT array_agg(a.adjacent_tank_id ORDER BY a.adjacent_tank_id) FROM tank_adjacency a WHERE a.tank_id = "tanks"."id"), '{}')`,
        lastCargo: sql<unknown>`(
          SELECT json_build_object('productId', h.product_id, 'productName', p.name, 'categoryCode', h.category_code,
                                   'loadedAt', h.loaded_at, 'dischargedAt', h.discharged_at)
          FROM tank_cargo_history h JOIN products p ON p.id = h.product_id
          WHERE h.tank_id = "tanks"."id" ORDER BY h.loaded_at DESC LIMIT 1)`,
      })
      .from(tanks)
      .where(eq(tanks.vesselId, id))
      .orderBy(asc(tanks.row), asc(tanks.side));
    return rows.map((r) => ({ ...r.tank, adjacentTankIds: r.adjacentTankIds, lastCargo: r.lastCargo }));
  });

  app.get("/vessels/:id/voyages", async (req) => {
    const { id } = parse(textIdParam, req.params);
    const q = parse(listQuery, req.query);
    await ensureVessel(app.db, id);
    const rows = await app.db
      .select(voyageListSelect)
      .from(voyages)
      .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
      .where(eq(voyages.vesselId, id))
      .orderBy(desc(voyages.startDate))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(voyages).where(eq(voyages.vesselId, id))) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/vessels/:id/certificates", async (req) => {
    const { id } = parse(textIdParam, req.params);
    await ensureVessel(app.db, id);
    return app.db
      .select({
        id: vesselCertificates.id,
        vesselId: vesselCertificates.vesselId,
        type: vesselCertificates.type,
        issuedBy: vesselCertificates.issuedBy,
        issuedOn: vesselCertificates.issuedOn,
        expiresOn: vesselCertificates.expiresOn,
        reference: vesselCertificates.reference,
        daysToExpiry: sql<number>`(${vesselCertificates.expiresOn} - CURRENT_DATE)::int`,
      })
      .from(vesselCertificates)
      .where(eq(vesselCertificates.vesselId, id))
      .orderBy(asc(vesselCertificates.expiresOn));
  });

  app.get("/vessels/:id/inspections", async (req) => {
    const { id } = parse(textIdParam, req.params);
    await ensureVessel(app.db, id);
    const rows = await app.db
      .select({ inspection: inspections, portName: ports.name })
      .from(inspections)
      .leftJoin(ports, eq(ports.id, inspections.portId))
      .where(eq(inspections.vesselId, id))
      .orderBy(desc(inspections.inspectedOn));
    return rows.map((r) => ({ ...r.inspection, portName: r.portName }));
  });

  app.get("/tanks/:id", async (req) => {
    const { id } = parse(textIdParam, req.params);
    const [row] = await app.db
      .select({ tank: tanks, vesselName: vessels.name })
      .from(tanks)
      .innerJoin(vessels, eq(vessels.id, tanks.vesselId))
      .where(eq(tanks.id, id));
    if (!row) throw notFound(`Tank ${id}`);

    const [adjacent, history, cleanings] = await Promise.all([
      app.db
        .select({ id: tanks.id, code: tanks.code })
        .from(tankAdjacency)
        .innerJoin(tanks, eq(tanks.id, tankAdjacency.adjacentTankId))
        .where(eq(tankAdjacency.tankId, id))
        .orderBy(asc(tanks.row)),
      app.db
        .select({
          id: tankCargoHistory.id,
          voyageId: tankCargoHistory.voyageId,
          voyageNumber: voyages.voyageNumber,
          cargoOrderId: tankCargoHistory.cargoOrderId,
          orderReference: cargoOrders.reference,
          productId: tankCargoHistory.productId,
          productName: products.name,
          categoryCode: tankCargoHistory.categoryCode,
          volumeM3: tankCargoHistory.volumeM3,
          loadedAt: tankCargoHistory.loadedAt,
          dischargedAt: tankCargoHistory.dischargedAt,
        })
        .from(tankCargoHistory)
        .innerJoin(products, eq(products.id, tankCargoHistory.productId))
        .leftJoin(voyages, eq(voyages.id, tankCargoHistory.voyageId))
        .leftJoin(cargoOrders, eq(cargoOrders.id, tankCargoHistory.cargoOrderId))
        .where(eq(tankCargoHistory.tankId, id))
        .orderBy(desc(tankCargoHistory.loadedAt)),
      app.db
        .select({ cleaning: tankCleanings, portName: ports.name })
        .from(tankCleanings)
        .leftJoin(ports, eq(ports.id, tankCleanings.portId))
        .where(eq(tankCleanings.tankId, id))
        .orderBy(desc(tankCleanings.performedAt)),
    ]);

    return {
      ...row.tank,
      vesselName: row.vesselName,
      adjacentTanks: adjacent,
      history,
      cleanings: cleanings.map((c) => ({ ...c.cleaning, portName: c.portName })),
    };
  });

  const tankPatch = z.object({ inService: z.boolean(), outOfServiceReason: z.string().trim().max(500).optional() });

  app.patch("/tanks/:id", async (req) => {
    requireRole(req, "planner", "operations");
    const { id } = parse(textIdParam, req.params);
    const body = parse(tankPatch, req.body);
    if (!body.inService && !body.outOfServiceReason) throw badRequest("Give a reason when taking a tank out of service");
    const [updated] = await app.db
      .update(tanks)
      .set({ inService: body.inService, outOfServiceReason: body.inService ? null : body.outOfServiceReason })
      .where(eq(tanks.id, id))
      .returning();
    if (!updated) throw notFound(`Tank ${id}`);
    await logActivity(app.db, {
      userId: req.user.id,
      entityType: "tank",
      entityId: id,
      action: body.inService ? "in_service" : "out_of_service",
      summary: body.inService ? `Returned tank ${id} to service` : `Took tank ${id} out of service: ${body.outOfServiceReason}`,
    });
    return updated;
  });
};

async function ensureVessel(db: import("../db/client.js").Db, id: string) {
  const [v] = await db.select({ id: vessels.id }).from(vessels).where(eq(vessels.id, id));
  if (!v) throw notFound(`Vessel ${id}`);
}
