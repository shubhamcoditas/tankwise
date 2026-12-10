import { and, count, desc, eq, type SQL } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { activityLog, users } from "../db/schema.js";
import { listQuery, offset } from "../lib/pagination.js";
import { parse } from "../lib/validate.js";

const activityQuery = listQuery.extend({ entityType: z.string().optional(), entityId: z.string().optional() });

export const activitySelect = {
  id: activityLog.id,
  userId: activityLog.userId,
  userName: users.name,
  entityType: activityLog.entityType,
  entityId: activityLog.entityId,
  action: activityLog.action,
  summary: activityLog.summary,
  createdAt: activityLog.createdAt,
};

export const activityRoutes: FastifyPluginAsync = async (app) => {
  app.get("/activity", async (req) => {
    const q = parse(activityQuery, req.query);
    const filters: SQL[] = [];
    if (q.entityType) filters.push(eq(activityLog.entityType, q.entityType));
    if (q.entityId) filters.push(eq(activityLog.entityId, q.entityId));
    const where = filters.length ? and(...filters) : undefined;
    const rows = await app.db
      .select(activitySelect)
      .from(activityLog)
      .leftJoin(users, eq(users.id, activityLog.userId))
      .where(where)
      .orderBy(desc(activityLog.createdAt), desc(activityLog.id))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(activityLog).where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });
};
