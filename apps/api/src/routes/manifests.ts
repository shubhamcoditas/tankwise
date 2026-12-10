import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { cargoOrders, customers, manifestLines, manifests, portCalls, ports, products, tanks, vessels, voyages } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { conflict, notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { idParam, parse } from "../lib/validate.js";

const manifestListQuery = listQuery.extend({
  status: z.enum(["draft", "issued", "void"]).optional(),
  voyageId: z.coerce.number().int().optional(),
  vesselId: z.string().optional(),
});

const lineCount = sql<number>`(SELECT COUNT(*)::int FROM manifest_lines l WHERE l.manifest_id = "manifests"."id")`;
const totalVolume = sql<number>`(SELECT COALESCE(SUM(l.volume_m3), 0)::int FROM manifest_lines l WHERE l.manifest_id = "manifests"."id")`;

export const manifestRoutes: FastifyPluginAsync = async (app) => {
  app.get("/manifests", async (req) => {
    const q = parse(manifestListQuery, req.query);
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(manifests.status, q.status));
    if (q.voyageId) filters.push(eq(manifests.voyageId, q.voyageId));
    if (q.vesselId) filters.push(eq(voyages.vesselId, q.vesselId));
    if (q.q) filters.push(or(ilike(manifests.reference, `%${q.q}%`), ilike(voyages.voyageNumber, `%${q.q}%`), ilike(ports.name, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;
    const base = () =>
      app.db
        .select({
          id: manifests.id,
          reference: manifests.reference,
          voyageId: manifests.voyageId,
          voyageNumber: voyages.voyageNumber,
          vesselId: vessels.id,
          vesselName: vessels.name,
          portCallId: manifests.portCallId,
          portName: ports.name,
          status: manifests.status,
          issuedAt: manifests.issuedAt,
          createdAt: manifests.createdAt,
          lineCount,
          totalVolumeM3: totalVolume,
        })
        .from(manifests)
        .innerJoin(voyages, eq(voyages.id, manifests.voyageId))
        .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
        .innerJoin(portCalls, eq(portCalls.id, manifests.portCallId))
        .innerJoin(ports, eq(ports.id, portCalls.portId))
        .$dynamic();
    const rows = await base()
      .where(where)
      .orderBy(orderBy(q, { reference: manifests.reference, issuedAt: manifests.issuedAt, status: manifests.status, createdAt: manifests.createdAt }, desc(manifests.createdAt)))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db
      .select({ total: count() })
      .from(manifests)
      .innerJoin(voyages, eq(voyages.id, manifests.voyageId))
      .innerJoin(portCalls, eq(portCalls.id, manifests.portCallId))
      .innerJoin(ports, eq(ports.id, portCalls.portId))
      .where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/manifests/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    return getManifest(app.db, id);
  });

  app.post("/manifests/:id/issue", async (req) => {
    requireRole(req, "operations");
    const { id } = parse(idParam, req.params);
    const [m] = await app.db.select().from(manifests).where(eq(manifests.id, id));
    if (!m) throw notFound(`Manifest ${id}`);
    if (m.status !== "draft") throw conflict(`Manifest ${m.reference} is ${m.status}. Only drafts can be issued.`);
    const [{ n }] = (await app.db.select({ n: count() }).from(manifestLines).where(eq(manifestLines.manifestId, id))) as [{ n: number }];
    if (n === 0) throw conflict(`Manifest ${m.reference} has no lines`);
    await app.db.update(manifests).set({ status: "issued", issuedAt: new Date(), issuedById: req.user.id }).where(eq(manifests.id, id));
    await logActivity(app.db, { userId: req.user.id, entityType: "manifest", entityId: id, action: "issued", summary: `Issued manifest ${m.reference}` });
    return getManifest(app.db, id);
  });

  app.post("/manifests/:id/void", async (req) => {
    requireRole(req);
    const { id } = parse(idParam, req.params);
    const [m] = await app.db.select().from(manifests).where(eq(manifests.id, id));
    if (!m) throw notFound(`Manifest ${id}`);
    if (m.status === "void") throw conflict(`Manifest ${m.reference} is already void`);
    await app.db.update(manifests).set({ status: "void" }).where(eq(manifests.id, id));
    await logActivity(app.db, { userId: req.user.id, entityType: "manifest", entityId: id, action: "voided", summary: `Voided manifest ${m.reference}` });
    return getManifest(app.db, id);
  });
};

async function getManifest(db: import("../db/client.js").Db, id: number) {
  const [row] = await db
    .select({ manifest: manifests, voyage: voyages, vessel: vessels, port: ports, call: portCalls })
    .from(manifests)
    .innerJoin(voyages, eq(voyages.id, manifests.voyageId))
    .innerJoin(vessels, eq(vessels.id, voyages.vesselId))
    .innerJoin(portCalls, eq(portCalls.id, manifests.portCallId))
    .innerJoin(ports, eq(ports.id, portCalls.portId))
    .where(eq(manifests.id, id));
  if (!row) throw notFound(`Manifest ${id}`);
  const lines = await db
    .select({
      id: manifestLines.id,
      cargoOrderId: manifestLines.cargoOrderId,
      orderReference: cargoOrders.reference,
      productName: products.name,
      categoryCode: products.categoryCode,
      unNumber: products.unNumber,
      customerName: customers.name,
      tankId: manifestLines.tankId,
      tankCode: tanks.code,
      volumeM3: manifestLines.volumeM3,
      billOfLading: manifestLines.billOfLading,
    })
    .from(manifestLines)
    .innerJoin(cargoOrders, eq(cargoOrders.id, manifestLines.cargoOrderId))
    .innerJoin(products, eq(products.id, cargoOrders.productId))
    .innerJoin(customers, eq(customers.id, cargoOrders.customerId))
    .innerJoin(tanks, eq(tanks.id, manifestLines.tankId))
    .where(eq(manifestLines.manifestId, id))
    .orderBy(asc(manifestLines.billOfLading));
  return { ...row.manifest, voyage: row.voyage, vessel: row.vessel, port: row.port, portCall: row.call, lines };
}
