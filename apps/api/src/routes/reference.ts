import type { FastifyPluginAsync } from "fastify";
import { asc } from "drizzle-orm";
import { cargoCategories, coatings, customers, ports } from "../db/schema.js";

export const referenceRoutes: FastifyPluginAsync = async (app) => {
  app.get("/reference", async () => {
    const [coatingRows, categoryRows, regionRows, segmentRows] = await Promise.all([
      app.db.select().from(coatings).orderBy(asc(coatings.name)),
      app.db.select().from(cargoCategories).orderBy(asc(cargoCategories.name)),
      app.db.selectDistinct({ region: ports.region }).from(ports).orderBy(asc(ports.region)),
      app.db.selectDistinct({ segment: customers.segment }).from(customers).orderBy(asc(customers.segment)),
    ]);
    return {
      coatings: coatingRows,
      categories: categoryRows,
      regions: regionRows.map((r) => r.region),
      segments: segmentRows.map((r) => r.segment),
    };
  });
};
