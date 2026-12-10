import { and, asc, count, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { customers } from "../db/schema.js";
import { logActivity } from "../lib/activity.js";
import { requireRole } from "../lib/auth.js";
import { conflict, notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { boolParam, idParam, parse } from "../lib/validate.js";

const customerListQuery = listQuery.extend({ segment: z.string().optional(), active: boolParam.optional() });

const customerFields = z.object({
  name: z.string().trim().min(2).max(200),
  country: z.string().trim().min(2).max(100),
  segment: z.string().trim().min(2).max(100),
  contactName: z.string().trim().min(2).max(200),
  contactEmail: z.string().email(),
  phone: z.string().trim().min(5).max(40),
  paymentTermsDays: z.number().int().min(0).max(180),
  creditLimitUsd: z.number().int().min(0),
  active: z.boolean().optional(),
});

const orderCount = sql<number>`(SELECT COUNT(*)::int FROM cargo_orders o WHERE o.customer_id = "customers"."id")`;
const openOrders = sql<number>`(SELECT COUNT(*)::int FROM cargo_orders o WHERE o.customer_id = "customers"."id" AND o.status IN ('open', 'planned'))`;
const freight12m = sql<number>`(SELECT COALESCE(SUM(o.volume_m3 * o.freight_rate_usd_per_m3), 0)::float FROM cargo_orders o
  WHERE o.customer_id = "customers"."id" AND o.status IN ('loaded', 'delivered') AND o.laycan_start >= CURRENT_DATE - interval '12 months')`;

export const customerRoutes: FastifyPluginAsync = async (app) => {
  app.get("/customers", async (req) => {
    const q = parse(customerListQuery, req.query);
    const filters: SQL[] = [];
    if (q.segment) filters.push(eq(customers.segment, q.segment));
    if (q.active !== undefined) filters.push(eq(customers.active, q.active));
    if (q.q) filters.push(or(ilike(customers.name, `%${q.q}%`), ilike(customers.contactName, `%${q.q}%`), ilike(customers.country, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;
    const rows = await app.db
      .select({ customer: customers, orderCount, openOrders, freightLast12MonthsUsd: freight12m })
      .from(customers)
      .where(where)
      .orderBy(orderBy(q, { name: customers.name, country: customers.country, segment: customers.segment, orderCount, freightLast12MonthsUsd: freight12m }, asc(customers.name)))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(customers).where(where)) as [{ total: number }];
    return {
      data: rows.map((r) => ({ ...r.customer, orderCount: r.orderCount, openOrders: r.openOrders, freightLast12MonthsUsd: r.freightLast12MonthsUsd })),
      total,
      page: q.page,
      pageSize: q.pageSize,
    };
  });

  app.get("/customers/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    const [row] = await app.db
      .select({
        customer: customers,
        orderCount,
        openOrders,
        freightLast12MonthsUsd: freight12m,
        volumeLast12MonthsM3: sql<number>`(SELECT COALESCE(SUM(o.volume_m3), 0)::int FROM cargo_orders o
          WHERE o.customer_id = "customers"."id" AND o.status IN ('loaded', 'delivered') AND o.laycan_start >= CURRENT_DATE - interval '12 months')`,
      })
      .from(customers)
      .where(eq(customers.id, id));
    if (!row) throw notFound(`Customer ${id}`);
    const { customer, ...stats } = row;
    return { ...customer, stats };
  });

  app.post("/customers", async (req, reply) => {
    requireRole(req, "commercial");
    const body = parse(customerFields, req.body);
    await ensureUniqueName(app.db, body.name);
    const [created] = await app.db.insert(customers).values(body).returning();
    await logActivity(app.db, { userId: req.user.id, entityType: "customer", entityId: created!.id, action: "created", summary: `Added customer ${created!.name}` });
    return reply.status(201).send(created);
  });

  app.patch("/customers/:id", async (req) => {
    requireRole(req, "commercial");
    const { id } = parse(idParam, req.params);
    const body = parse(customerFields.partial(), req.body);
    if (body.name) await ensureUniqueName(app.db, body.name, id);
    const [updated] = await app.db.update(customers).set(body).where(eq(customers.id, id)).returning();
    if (!updated) throw notFound(`Customer ${id}`);
    await logActivity(app.db, { userId: req.user.id, entityType: "customer", entityId: id, action: "updated", summary: `Updated customer ${updated.name}` });
    return updated;
  });
};

async function ensureUniqueName(db: import("../db/client.js").Db, name: string, exceptId?: number) {
  const [existing] = await db.select({ id: customers.id }).from(customers).where(ilike(customers.name, name));
  if (existing && existing.id !== exceptId) throw conflict(`A customer called "${name}" already exists`);
}
