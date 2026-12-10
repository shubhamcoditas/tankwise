import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { activityLog, cargoOrders, customers, manifestLines, manifests, ports, products, tanks, users, voyages } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { idParam, isoDate, parse } from "../lib/validate.js";

const loadPort = alias(ports, "load_port");
const dischargePort = alias(ports, "discharge_port");

const freightUsd = sql<number>`(${cargoOrders.volumeM3} * ${cargoOrders.freightRateUsdPerM3})::float`;

/** Columns for an order list row. Used by /orders, /voyages/:id and /customers/:id. */
export const orderListSelect = {
  id: cargoOrders.id,
  reference: cargoOrders.reference,
  customerId: cargoOrders.customerId,
  customerName: customers.name,
  productId: cargoOrders.productId,
  productName: products.name,
  categoryCode: products.categoryCode,
  volumeM3: cargoOrders.volumeM3,
  freightRateUsdPerM3: cargoOrders.freightRateUsdPerM3,
  freightUsd,
  loadPortId: cargoOrders.loadPortId,
  loadPortName: loadPort.name,
  dischargePortId: cargoOrders.dischargePortId,
  dischargePortName: dischargePort.name,
  laycanStart: cargoOrders.laycanStart,
  laycanEnd: cargoOrders.laycanEnd,
  status: cargoOrders.status,
  priority: cargoOrders.priority,
  voyageId: cargoOrders.voyageId,
  voyageNumber: voyages.voyageNumber,
  notes: cargoOrders.notes,
  createdAt: cargoOrders.createdAt,
  updatedAt: cargoOrders.updatedAt,
};

/** A list query for order rows with every join orderListSelect needs. Add .where(), .orderBy() and so on. */
export function selectOrderRows(db: Db) {
  return db
    .select(orderListSelect)
    .from(cargoOrders)
    .innerJoin(customers, eq(customers.id, cargoOrders.customerId))
    .innerJoin(products, eq(products.id, cargoOrders.productId))
    .innerJoin(loadPort, eq(loadPort.id, cargoOrders.loadPortId))
    .innerJoin(dischargePort, eq(dischargePort.id, cargoOrders.dischargePortId))
    .leftJoin(voyages, eq(voyages.id, cargoOrders.voyageId))
    .$dynamic();
}

const statusEnum = z.enum(["open", "planned", "loaded", "delivered", "cancelled"]);

const orderListQuery = listQuery.extend({
  status: z
    .string()
    .transform((s) => s.split(",").filter(Boolean))
    .pipe(z.array(statusEnum))
    .optional(),
  priority: z.enum(["low", "normal", "high"]).optional(),
  customerId: z.coerce.number().int().optional(),
  productId: z.coerce.number().int().optional(),
  category: z.string().optional(),
  loadPortId: z.coerce.number().int().optional(),
  dischargePortId: z.coerce.number().int().optional(),
  voyageId: z.coerce.number().int().optional(),
  laycanFrom: isoDate.optional(),
  laycanTo: isoDate.optional(),
});

const orderFields = z.object({
  customerId: z.number().int().positive(),
  productId: z.number().int().positive(),
  volumeM3: z.number().int().min(1).max(100_000),
  freightRateUsdPerM3: z.number().positive().max(10_000),
  loadPortId: z.number().int().positive(),
  dischargePortId: z.number().int().positive(),
  laycanStart: isoDate,
  laycanEnd: isoDate,
  priority: z.enum(["low", "normal", "high"]).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

const createBody = orderFields.superRefine(checkOrder);
const patchBody = orderFields.partial();
const cancelBody = z.object({ reason: z.string().trim().min(3).max(500) });

function checkOrder(o: Partial<z.infer<typeof orderFields>>, ctx: z.RefinementCtx) {
  if (o.laycanStart && o.laycanEnd && o.laycanEnd < o.laycanStart) {
    ctx.addIssue({ code: "custom", message: "Laycan end must be on or after laycan start", path: ["laycanEnd"] });
  }
  if (o.loadPortId && o.dischargePortId && o.loadPortId === o.dischargePortId) {
    ctx.addIssue({ code: "custom", message: "Load and discharge port must differ", path: ["dischargePortId"] });
  }
}

export const orderRoutes: FastifyPluginAsync = async (app) => {
  app.get("/orders", async (req) => {
    const q = parse(orderListQuery, req.query);
    const filters: SQL[] = [];
    if (q.status?.length) filters.push(inArray(cargoOrders.status, q.status));
    if (q.priority) filters.push(eq(cargoOrders.priority, q.priority));
    if (q.customerId) filters.push(eq(cargoOrders.customerId, q.customerId));
    if (q.productId) filters.push(eq(cargoOrders.productId, q.productId));
    if (q.category) filters.push(eq(products.categoryCode, q.category));
    if (q.loadPortId) filters.push(eq(cargoOrders.loadPortId, q.loadPortId));
    if (q.dischargePortId) filters.push(eq(cargoOrders.dischargePortId, q.dischargePortId));
    if (q.voyageId) filters.push(eq(cargoOrders.voyageId, q.voyageId));
    if (q.laycanFrom) filters.push(gte(cargoOrders.laycanStart, q.laycanFrom));
    if (q.laycanTo) filters.push(lte(cargoOrders.laycanStart, q.laycanTo));
    if (q.q) {
      const like = `%${q.q}%`;
      filters.push(or(ilike(cargoOrders.reference, like), ilike(customers.name, like), ilike(products.name, like))!);
    }
    const where = filters.length ? and(...filters) : undefined;

    const rows = await selectOrderRows(app.db)
      .where(where)
      .orderBy(
        orderBy(
          q,
          {
            reference: cargoOrders.reference,
            customerName: customers.name,
            productName: products.name,
            volumeM3: cargoOrders.volumeM3,
            freightRateUsdPerM3: cargoOrders.freightRateUsdPerM3,
            freightUsd,
            laycanStart: cargoOrders.laycanStart,
            status: cargoOrders.status,
            priority: cargoOrders.priority,
            createdAt: cargoOrders.createdAt,
          },
          desc(cargoOrders.laycanStart),
        ),
        desc(cargoOrders.id),
      )
      .limit(q.pageSize)
      .offset(offset(q));

    const [{ total }] = (await app.db
      .select({ total: count() })
      .from(cargoOrders)
      .innerJoin(customers, eq(customers.id, cargoOrders.customerId))
      .innerJoin(products, eq(products.id, cargoOrders.productId))
      .where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/orders/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    return getOrder(app.db, id);
  });

  app.post("/orders", async (req, reply) => {
    requireRole(req, "commercial", "planner");
    const body = parse(createBody, req.body);
    await checkReferences(app.db, body);

    const year = String(new Date().getUTCFullYear()).slice(2);
    const created = await app.db.transaction(async (tx) => {
      // Lock the table briefly so two orders never get the same reference.
      await tx.execute(sql`LOCK TABLE cargo_orders IN SHARE ROW EXCLUSIVE MODE`);
      const [last] = await tx
        .select({ reference: cargoOrders.reference })
        .from(cargoOrders)
        .where(ilike(cargoOrders.reference, `CO-${year}-%`))
        .orderBy(desc(cargoOrders.reference))
        .limit(1);
      const next = last ? Number(last.reference.slice(6)) + 1 : 1;
      const [row] = await tx
        .insert(cargoOrders)
        .values({ ...body, reference: `CO-${year}-${String(next).padStart(5, "0")}`, createdById: req.user.id })
        .returning();
      return row!;
    });
    await logActivity(app.db, {
      userId: req.user.id,
      entityType: "cargo_order",
      entityId: created.id,
      action: "created",
      summary: `Created ${created.reference}: ${created.volumeM3.toLocaleString("en-US")} m³`,
    });
    return reply.status(201).send(await getOrder(app.db, created.id));
  });

  app.patch("/orders/:id", async (req) => {
    requireRole(req, "commercial", "planner");
    const { id } = parse(idParam, req.params);
    const body = parse(patchBody, req.body);
    const [current] = await app.db.select().from(cargoOrders).where(eq(cargoOrders.id, id));
    if (!current) throw notFound(`Cargo order ${id}`);
    if (current.status !== "open") throw conflict(`Only open orders can be edited. ${current.reference} is ${current.status}.`);
    const merged = { ...current, ...body };
    const issues: string[] = [];
    checkOrder(merged, { addIssue: (i: { message: string }) => issues.push(i.message) } as unknown as z.RefinementCtx);
    if (issues.length) throw badRequest(issues.join(". "));
    await checkReferences(app.db, body);

    await app.db.update(cargoOrders).set({ ...body, updatedAt: new Date() }).where(eq(cargoOrders.id, id));
    await logActivity(app.db, {
      userId: req.user.id,
      entityType: "cargo_order",
      entityId: id,
      action: "updated",
      summary: `Updated ${current.reference}: ${Object.keys(body).join(", ")}`,
    });
    return getOrder(app.db, id);
  });

  app.post("/orders/:id/cancel", async (req) => {
    requireRole(req, "commercial", "planner");
    const { id } = parse(idParam, req.params);
    const { reason } = parse(cancelBody, req.body);
    const [current] = await app.db.select().from(cargoOrders).where(eq(cargoOrders.id, id));
    if (!current) throw notFound(`Cargo order ${id}`);
    if (current.status !== "open" && current.status !== "planned") {
      throw conflict(`${current.reference} is ${current.status} and cannot be cancelled`);
    }
    await app.db
      .update(cargoOrders)
      .set({ status: "cancelled", voyageId: null, notes: [current.notes, `Cancelled: ${reason}`].filter(Boolean).join("\n"), updatedAt: new Date() })
      .where(eq(cargoOrders.id, id));
    await logActivity(app.db, { userId: req.user.id, entityType: "cargo_order", entityId: id, action: "cancelled", summary: `Cancelled ${current.reference}: ${reason}` });
    return getOrder(app.db, id);
  });
};

async function checkReferences(db: Db, o: { customerId?: number; productId?: number; loadPortId?: number; dischargePortId?: number }) {
  const checks: [unknown, string][] = [];
  if (o.customerId) {
    const [c] = await db.select({ active: customers.active }).from(customers).where(eq(customers.id, o.customerId));
    if (!c) checks.push([o.customerId, "Customer does not exist"]);
    else if (!c.active) checks.push([o.customerId, "Customer is inactive"]);
  }
  if (o.productId) {
    const [p] = await db.select({ id: products.id }).from(products).where(eq(products.id, o.productId));
    if (!p) checks.push([o.productId, "Product does not exist"]);
  }
  for (const portId of [o.loadPortId, o.dischargePortId]) {
    if (!portId) continue;
    const [p] = await db.select({ id: ports.id }).from(ports).where(eq(ports.id, portId));
    if (!p) checks.push([portId, `Port ${portId} does not exist`]);
  }
  if (checks.length) throw badRequest(checks.map((c) => c[1]).join(". "));
}

export async function getOrder(db: Db, id: number) {
  const [order] = await db.select().from(cargoOrders).where(eq(cargoOrders.id, id));
  if (!order) throw notFound(`Cargo order ${id}`);
  const [[customer], [product], [lp], [dp], voyage, lines, activity] = await Promise.all([
    db.select().from(customers).where(eq(customers.id, order.customerId)),
    db.select().from(products).where(eq(products.id, order.productId)),
    db.select().from(ports).where(eq(ports.id, order.loadPortId)),
    db.select().from(ports).where(eq(ports.id, order.dischargePortId)),
    order.voyageId ? db.select().from(voyages).where(eq(voyages.id, order.voyageId)).then((r) => r[0] ?? null) : Promise.resolve(null),
    db
      .select({
        id: manifestLines.id,
        manifestId: manifestLines.manifestId,
        manifestReference: manifests.reference,
        manifestStatus: manifests.status,
        tankId: manifestLines.tankId,
        tankCode: tanks.code,
        volumeM3: manifestLines.volumeM3,
        billOfLading: manifestLines.billOfLading,
      })
      .from(manifestLines)
      .innerJoin(manifests, eq(manifests.id, manifestLines.manifestId))
      .innerJoin(tanks, eq(tanks.id, manifestLines.tankId))
      .where(eq(manifestLines.cargoOrderId, id))
      .orderBy(asc(manifestLines.billOfLading)),
    db
      .select({
        id: activityLog.id,
        userId: activityLog.userId,
        userName: users.name,
        entityType: activityLog.entityType,
        entityId: activityLog.entityId,
        action: activityLog.action,
        summary: activityLog.summary,
        createdAt: activityLog.createdAt,
      })
      .from(activityLog)
      .leftJoin(users, eq(users.id, activityLog.userId))
      .where(and(eq(activityLog.entityType, "cargo_order"), eq(activityLog.entityId, String(id))))
      .orderBy(desc(activityLog.createdAt)),
  ]);
  return {
    ...order,
    freightUsd: order.volumeM3 * order.freightRateUsdPerM3,
    customer,
    product,
    loadPort: lp,
    dischargePort: dp,
    voyage,
    manifestLines: lines,
    activity,
  };
}
