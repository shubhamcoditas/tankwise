import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { users } from "../db/schema.js";
import { authenticate, type AuthUser } from "../lib/auth.js";
import { HttpError, notFound } from "../lib/errors.js";
import { parse } from "../lib/validate.js";

const loginBody = z.object({ email: z.string().email(), password: z.string().min(1) });

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/auth/login", async (req) => {
    const { email, password } = parse(loginBody, req.body);
    const [user] = await app.db.select().from(users).where(eq(users.email, email.toLowerCase()));
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new HttpError(401, "unauthorized", "Email or password is wrong");
    }
    await app.db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    const payload: AuthUser = { id: user.id, email: user.email, name: user.name, role: user.role };
    return { token: app.jwt.sign(payload), user: payload };
  });

  app.get("/auth/me", { onRequest: authenticate }, async (req) => {
    const [user] = await app.db
      .select({ id: users.id, email: users.email, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, req.user.id));
    if (!user) throw notFound("User");
    return user;
  });
};
