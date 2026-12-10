import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb } from "../src/db/client.js";

export type Role = "admin" | "planner" | "ops" | "commercial" | "viewer";

/** Starts the app against the test database and signs in each seeded user. */
export function useApp() {
  const ctx = {} as { app: FastifyInstance; tokens: Record<Role, string>; close: () => Promise<void> };
  beforeAll(async () => {
    const { db, sql } = createDb(process.env.TEST_DATABASE_URL ?? "postgres://tankwise:tankwise@localhost:5432/tankwise_test");
    ctx.app = await buildApp({ db, jwtSecret: "test-secret" });
    ctx.tokens = {} as Record<Role, string>;
    for (const role of ["admin", "planner", "ops", "commercial", "viewer"] as Role[]) {
      const res = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: `${role}@tankwise.test`, password: "tankwise" } });
      ctx.tokens[role] = res.json().token;
    }
    ctx.close = async () => {
      await ctx.app.close();
      await sql.end();
    };
  });
  afterAll(async () => ctx.close());
  return ctx;
}

/** Shorthand for an authenticated request. */
export function api(ctx: ReturnType<typeof useApp>, role: Role = "admin") {
  const call = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE") => (url: string, payload?: unknown) =>
    ctx.app.inject({ method, url: `/api${url}`, headers: { authorization: `Bearer ${ctx.tokens[role]}` }, payload: payload as object });
  return { get: call("GET"), post: call("POST"), patch: call("PATCH"), put: call("PUT") };
}
