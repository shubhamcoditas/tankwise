import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import Fastify, { type FastifyError } from "fastify";
import type { Db } from "./db/client.js";
import { authenticate } from "./lib/auth.js";
import { HttpError } from "./lib/errors.js";
import { activityRoutes } from "./routes/activity.js";
import { authRoutes } from "./routes/auth.js";
import { cleaningRoutes } from "./routes/cleanings.js";
import { customerRoutes } from "./routes/customers.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { manifestRoutes } from "./routes/manifests.js";
import { orderRoutes } from "./routes/orders.js";
import { portRoutes } from "./routes/ports.js";
import { productRoutes } from "./routes/products.js";
import { referenceRoutes } from "./routes/reference.js";
import { ruleRoutes } from "./routes/rules.js";
import { userRoutes } from "./routes/users.js";
import { vesselRoutes } from "./routes/vessels.js";
import { voyageRoutes } from "./routes/voyages.js";

declare module "fastify" {
  interface FastifyInstance {
    db: Db;
  }
}

export interface AppOptions {
  db: Db;
  jwtSecret: string;
  logger?: boolean;
}

export async function buildApp({ db, jwtSecret, logger = false }: AppOptions) {
  const app = Fastify({ logger });
  app.decorate("db", db);
  await app.register(cors, { origin: true });
  await app.register(jwt, { secret: jwtSecret, sign: { expiresIn: "12h" } });

  app.setErrorHandler((err: FastifyError | HttpError, req, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if ((err as FastifyError).validation || (err as FastifyError).statusCode === 400) {
      return reply.status(400).send({ error: { code: "bad_request", message: err.message } });
    }
    req.log.error(err);
    return reply.status(500).send({ error: { code: "internal", message: "Something went wrong" } });
  });
  app.setNotFoundHandler((req, reply) => {
    reply.status(404).send({ error: { code: "not_found", message: `No route for ${req.method} ${req.url}` } });
  });

  app.get("/api/health", async () => ({ ok: true }));

  await app.register(
    async (api) => {
      await api.register(authRoutes);
      await api.register(async (secured) => {
        secured.addHook("onRequest", authenticate);
        await secured.register(dashboardRoutes);
        await secured.register(referenceRoutes);
        await secured.register(vesselRoutes);
        await secured.register(portRoutes);
        await secured.register(productRoutes);
        await secured.register(customerRoutes);
        await secured.register(orderRoutes);
        await secured.register(voyageRoutes);
        await secured.register(manifestRoutes);
        await secured.register(cleaningRoutes);
        await secured.register(ruleRoutes);
        await secured.register(userRoutes);
        await secured.register(activityRoutes);
      });
    },
    { prefix: "/api" },
  );

  return app;
}
