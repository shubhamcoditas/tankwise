import { describe, expect, it } from "vitest";
import { api, useApp } from "./helpers.js";

describe("voyages, manifests and rules", () => {
  const ctx = useApp();

  it("shows a voyage with port calls, orders and tank loads", async () => {
    const list = (await api(ctx).get("/voyages?status=completed&pageSize=1")).json();
    const v = (await api(ctx).get(`/voyages/${list.data[0].id}`)).json();
    expect(v.portCalls.length).toBeGreaterThan(1);
    expect(v.orders.length).toBeGreaterThan(0);
    expect(v.tankLoads.length).toBeGreaterThan(0);
    expect(v.stats.utilisationPct).toBeGreaterThan(0);
  });

  it("works out a voyage's net revenue as freight minus cleaning cost minus $200 per cleaning hour", async () => {
    const list = (await api(ctx).get("/voyages?status=completed&pageSize=1")).json();
    const { stats } = (await api(ctx).get(`/voyages/${list.data[0].id}`)).json();
    expect(stats.cleaningHours).toBeGreaterThan(0);
    expect(stats.cleaningTimeChargeUsd).toBe(stats.cleaningHours * 200);
    expect(stats.netRevenueUsd).toBeCloseTo(stats.freightUsd - stats.cleaningCostUsd - stats.cleaningHours * 200, 2);
  });

  it("creates a voyage with the next number for that ship", async () => {
    const res = await api(ctx, "planner").post("/voyages", { vesselId: "V3", startDate: "2027-06-01", endDate: "2027-07-01" });
    expect(res.statusCode).toBe(201);
    expect(res.json().voyageNumber).toMatch(/^V3-2027-\d{2}$/);
    expect(res.json().status).toBe("planned");
  });

  it("refuses a voyage for a ship in drydock", async () => {
    const res = await api(ctx, "planner").post("/voyages", { vesselId: "V9", startDate: "2027-06-01", endDate: "2027-07-01" });
    expect(res.statusCode).toBe(400);
  });

  it("only allows valid status changes", async () => {
    const created = (await api(ctx, "planner").post("/voyages", { vesselId: "V1", startDate: "2027-08-01", endDate: "2027-09-01" })).json();
    expect((await api(ctx, "planner").patch(`/voyages/${created.id}`, { status: "completed" })).statusCode).toBe(400);
    expect((await api(ctx, "planner").patch(`/voyages/${created.id}`, { status: "in_progress" })).json().status).toBe("in_progress");
  });

  it("sends a cancelled voyage's orders back to open", async () => {
    const planned = (await api(ctx).get("/voyages?status=planned&pageSize=50")).json();
    const voyage = planned.data.find((v: { orderCount: number }) => v.orderCount > 0);
    const before = (await api(ctx).get(`/voyages/${voyage.id}`)).json();
    expect((await api(ctx, "planner").patch(`/voyages/${voyage.id}`, { status: "cancelled" })).json().status).toBe("cancelled");
    const order = (await api(ctx).get(`/orders/${before.orders[0].id}`)).json();
    expect(order.status).toBe("open");
    expect(order.voyageId).toBeNull();
  });

  it("delivers a voyage's loaded orders when it completes", async () => {
    const running = (await api(ctx).get("/voyages?status=in_progress&pageSize=50")).json();
    const id = running.data.find((v: { orderCount: number }) => v.orderCount > 0).id;
    await api(ctx, "ops").patch(`/voyages/${id}`, { status: "completed" });
    const after = (await api(ctx).get(`/voyages/${id}`)).json();
    expect(after.orders.length).toBeGreaterThan(0);
    expect(after.orders.every((o: { status: string }) => o.status === "delivered")).toBe(true);
  });

  it("issues a draft manifest once", async () => {
    const drafts = (await api(ctx).get("/manifests?status=draft&pageSize=1")).json();
    expect(drafts.total).toBeGreaterThan(0);
    const id = drafts.data[0].id;
    const res = await api(ctx, "ops").post(`/manifests/${id}/issue`);
    expect(res.json().status).toBe("issued");
    expect((await api(ctx, "ops").post(`/manifests/${id}/issue`)).statusCode).toBe(409);
  });

  it("has a compatibility rule for every pair of categories", async () => {
    const [rules, ref] = await Promise.all([api(ctx).get("/rules/compatibility"), api(ctx).get("/reference")]);
    const n = ref.json().categories.length;
    expect(rules.json()).toHaveLength(n * n);
  });

  it("lets only admins change a rule", async () => {
    const body = { allowed: true, cleaningLevel: "standard", cleaningCostUsd: 5000, cleaningHours: 12 };
    expect((await api(ctx, "planner").put("/rules/compatibility/acid/alkali", body)).statusCode).toBe(403);
    const res = await api(ctx, "admin").put("/rules/compatibility/acid/alkali", body);
    expect(res.json()).toMatchObject(body);
  });

  it("stores adjacency pairs once whatever the order", async () => {
    const res = await api(ctx, "admin").put("/rules/adjacency/solvent/acid", { canBeAdjacent: true, reason: "Reviewed by safety team." });
    expect(res.json()).toMatchObject({ categoryA: "acid", categoryB: "solvent" });
  });

  it("builds the dashboard", async () => {
    const d = (await api(ctx).get("/dashboard")).json();
    expect(d.stats.activeVessels).toBe(10);
    expect(d.revenueByMonth).toHaveLength(12);
    expect(d.volumeByCategory.length).toBe(10);
  });
});
