import { describe, expect, it } from "vitest";
import { api, useApp } from "./helpers.js";

describe("auth", () => {
  const ctx = useApp();

  it("signs in with the seeded password", async () => {
    const res = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "planner@tankwise.test", password: "tankwise" } });
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({ email: "planner@tankwise.test", role: "planner" });
  });

  it("rejects a wrong password", async () => {
    const res = await ctx.app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "planner@tankwise.test", password: "nope" } });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("unauthorized");
  });

  it("blocks requests without a token", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/api/vessels" });
    expect(res.statusCode).toBe(401);
  });

  it("returns the signed-in user", async () => {
    const res = await api(ctx, "ops").get("/auth/me");
    expect(res.json()).toMatchObject({ email: "ops@tankwise.test", role: "operations" });
  });

  it("only lets admins list users", async () => {
    expect((await api(ctx, "viewer").get("/users")).statusCode).toBe(403);
    expect((await api(ctx, "admin").get("/users")).statusCode).toBe(200);
  });
});
