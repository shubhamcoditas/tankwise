import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { activityLog, portCalls, ports, users, vesselCertificates, vessels, voyages } from "../db/schema.js";
import { activitySelect } from "./activity.js";
import { upcomingPortCallSelect } from "./ports.js";

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get("/dashboard", async () => {
    const db = app.db;
    const [[stats], revenueByMonth, ordersByStatus, volumeByCategory, upcomingPortCalls, expiringCertificates, recentActivity] = await Promise.all([
      db.execute<Record<string, number>>(sql`
        SELECT
          (SELECT COUNT(*)::int FROM vessels WHERE status = 'active') AS "activeVessels",
          (SELECT COALESCE(SUM(t.capacity_m3), 0)::int FROM tanks t JOIN vessels v ON v.id = t.vessel_id WHERE v.status = 'active' AND t.in_service) AS "totalCapacityM3",
          (SELECT COUNT(*)::int FROM cargo_orders WHERE status = 'open') AS "openOrders",
          (SELECT COALESCE(SUM(volume_m3), 0)::int FROM cargo_orders WHERE status = 'open') AS "openVolumeM3",
          (SELECT COUNT(*)::int FROM voyages WHERE status = 'in_progress') AS "voyagesInProgress",
          (SELECT COALESCE(SUM(volume_m3 * freight_rate_usd_per_m3), 0)::float FROM cargo_orders
            WHERE status IN ('loaded', 'delivered') AND laycan_start >= date_trunc('year', CURRENT_DATE)) AS "freightYtdUsd",
          (SELECT COALESCE(SUM(cost_usd), 0)::int FROM tank_cleanings
            WHERE status <> 'scheduled' AND performed_at >= date_trunc('year', CURRENT_DATE)) AS "cleaningCostYtdUsd"`),
      db.execute<{ month: string; freightUsd: number; cleaningUsd: number }>(sql`
        WITH months AS (
          SELECT to_char(m, 'YYYY-MM') AS month FROM generate_series(date_trunc('month', CURRENT_DATE) - interval '11 months', date_trunc('month', CURRENT_DATE), interval '1 month') m
        )
        SELECT months.month,
          COALESCE((SELECT SUM(volume_m3 * freight_rate_usd_per_m3) FROM cargo_orders
                    WHERE status IN ('loaded', 'delivered') AND to_char(laycan_start, 'YYYY-MM') = months.month), 0)::float AS "freightUsd",
          COALESCE((SELECT SUM(cost_usd) FROM tank_cleanings WHERE to_char(performed_at, 'YYYY-MM') = months.month), 0)::float AS "cleaningUsd"
        FROM months ORDER BY months.month`),
      db.execute<{ status: string; count: number }>(sql`SELECT status, COUNT(*)::int AS count FROM cargo_orders GROUP BY status ORDER BY status`),
      db.execute<{ categoryCode: string; name: string; colour: string; volumeM3: number }>(sql`
        SELECT c.code AS "categoryCode", c.name, c.colour, COALESCE(SUM(o.volume_m3), 0)::int AS "volumeM3"
        FROM cargo_categories c
        LEFT JOIN products p ON p.category_code = c.code
        LEFT JOIN cargo_orders o ON o.product_id = p.id AND o.status IN ('loaded', 'delivered') AND o.laycan_start >= CURRENT_DATE - interval '12 months'
        GROUP BY c.code, c.name, c.colour ORDER BY "volumeM3" DESC`),
      db
        .select(upcomingPortCallSelect)
        .from(portCalls)
        .innerJoin(voyages, eq(voyages.id, portCalls.voyageId))
        .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
        .innerJoin(ports, eq(ports.id, portCalls.portId))
        .where(and(isNull(portCalls.ata), gte(portCalls.eta, sql`now()`)))
        .orderBy(asc(portCalls.eta))
        .limit(10),
      db
        .select({ id: vesselCertificates.id, vesselId: vessels.id, vesselName: vessels.name, type: vesselCertificates.type, expiresOn: vesselCertificates.expiresOn })
        .from(vesselCertificates)
        .innerJoin(vessels, eq(vessels.id, vesselCertificates.vesselId))
        .where(lte(vesselCertificates.expiresOn, sql`CURRENT_DATE + 90`))
        .orderBy(asc(vesselCertificates.expiresOn)),
      db.select(activitySelect).from(activityLog).leftJoin(users, eq(users.id, activityLog.userId)).orderBy(desc(activityLog.createdAt), desc(activityLog.id)).limit(15),
    ]);
    return { stats, revenueByMonth, ordersByStatus, volumeByCategory, upcomingPortCalls, expiringCertificates, recentActivity };
  });
};
