import { and, arrayContains, asc, count, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { cargoCategories, compatibilityRules, products } from "../db/schema.js";
import { notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { boolParam, idParam, parse } from "../lib/validate.js";

const productListQuery = listQuery.extend({
  category: z.string().optional(),
  needsHeating: boolParam.optional(),
  heatSensitive: boolParam.optional(),
  coating: z.string().optional(),
});

export const productRoutes: FastifyPluginAsync = async (app) => {
  app.get("/products", async (req) => {
    const q = parse(productListQuery, req.query);
    const filters: SQL[] = [];
    if (q.category) filters.push(eq(products.categoryCode, q.category));
    if (q.needsHeating !== undefined) filters.push(eq(products.needsHeating, q.needsHeating));
    if (q.heatSensitive !== undefined) filters.push(eq(products.heatSensitive, q.heatSensitive));
    if (q.coating) filters.push(arrayContains(products.allowedCoatings, [q.coating]));
    if (q.q) filters.push(or(ilike(products.name, `%${q.q}%`), ilike(products.unNumber, `%${q.q}%`))!);
    const where = filters.length ? and(...filters) : undefined;

    const rows = await app.db
      .select()
      .from(products)
      .where(where)
      .orderBy(
        orderBy(
          q,
          { name: products.name, categoryCode: products.categoryCode, specificGravity: products.specificGravity, flashPointC: products.flashPointC, unNumber: products.unNumber },
          asc(products.name),
        ),
      )
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(products).where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/products/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    const [product] = await app.db.select().from(products).where(eq(products.id, id));
    if (!product) throw notFound(`Product ${id}`);
    const [[category], asNext, asPrevious, [stats]] = await Promise.all([
      app.db.select().from(cargoCategories).where(eq(cargoCategories.code, product.categoryCode)),
      app.db.select().from(compatibilityRules).where(eq(compatibilityRules.nextCategory, product.categoryCode)).orderBy(asc(compatibilityRules.previousCategory)),
      app.db.select().from(compatibilityRules).where(eq(compatibilityRules.previousCategory, product.categoryCode)).orderBy(asc(compatibilityRules.nextCategory)),
      app.db.execute<{ ordersLast12Months: number; volumeLast12MonthsM3: number }>(sql`
        SELECT COUNT(*)::int AS "ordersLast12Months", COALESCE(SUM(volume_m3), 0)::int AS "volumeLast12MonthsM3"
        FROM cargo_orders WHERE product_id = ${id} AND status <> 'cancelled' AND laycan_start >= CURRENT_DATE - interval '12 months'`),
    ]);
    return { ...product, category, compatibility: { asNext, asPrevious }, stats };
  });
};
