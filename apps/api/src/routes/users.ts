import bcrypt from "bcryptjs";
import { asc, count, eq, ilike, or } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { users } from "../db/schema.js";
import { requireRole } from "../lib/auth.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { listQuery, offset, orderBy } from "../lib/pagination.js";
import { idParam, parse } from "../lib/validate.js";

const roleEnum = z.enum(["admin", "planner", "operations", "commercial", "viewer"]);
const createBody = z.object({ email: z.string().email(), name: z.string().trim().min(2).max(200), role: roleEnum, password: z.string().min(8) });
const patchBody = z.object({ name: z.string().trim().min(2).max(200).optional(), role: roleEnum.optional(), active: z.boolean().optional(), password: z.string().min(8).optional() });

const publicColumns = { id: users.id, email: users.email, name: users.name, role: users.role, active: users.active, lastLoginAt: users.lastLoginAt, createdAt: users.createdAt };

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get("/users", async (req) => {
    requireRole(req);
    const q = parse(listQuery, req.query);
    const where = q.q ? or(ilike(users.name, `%${q.q}%`), ilike(users.email, `%${q.q}%`)) : undefined;
    const rows = await app.db
      .select(publicColumns)
      .from(users)
      .where(where)
      .orderBy(orderBy(q, { name: users.name, email: users.email, role: users.role, lastLoginAt: users.lastLoginAt }, asc(users.name)))
      .limit(q.pageSize)
      .offset(offset(q));
    const [{ total }] = (await app.db.select({ total: count() }).from(users).where(where)) as [{ total: number }];
    return { data: rows, total, page: q.page, pageSize: q.pageSize };
  });

  app.post("/users", async (req, reply) => {
    requireRole(req);
    const body = parse(createBody, req.body);
    const email = body.email.toLowerCase();
    const [existing] = await app.db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (existing) throw conflict(`${email} already has an account`);
    const [created] = await app.db
      .insert(users)
      .values({ email, name: body.name, role: body.role, passwordHash: await bcrypt.hash(body.password, 10) })
      .returning(publicColumns);
    return reply.status(201).send(created);
  });

  app.patch("/users/:id", async (req) => {
    requireRole(req);
    const { id } = parse(idParam, req.params);
    const body = parse(patchBody, req.body);
    if (id === req.user.id && (body.active === false || (body.role && body.role !== "admin"))) {
      throw badRequest("You cannot deactivate yourself or remove your own admin role");
    }
    const { password, ...rest } = body;
    const [updated] = await app.db
      .update(users)
      .set({ ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) })
      .where(eq(users.id, id))
      .returning(publicColumns);
    if (!updated) throw notFound(`User ${id}`);
    return updated;
  });
};
