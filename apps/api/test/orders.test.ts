import { describe, expect, it } from "vitest";
import { api, useApp } from "./helpers.js";

const newOrder = {
  customerId: 1,
  productId: 1,
  volumeM3: 2500,
  freightRateUsdPerM3: 41.5,
  loadPortId: 1,
  dischargePortId: 17,
  laycanStart: "2027-01-10",
  laycanEnd: "2027-01-15",
  priority: "high",
};

describe("cargo orders", () => {
  const ctx = useApp();

  it("lists orders with paging, filters and sorting", async () => {
    const res = await api(ctx).get("/orders?status=open&pageSize=5&sort=volumeM3&order=desc");
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(5);
    expect(body.total).toBeGreaterThan(100);
    expect(body.data.every((o: { status: string }) => o.status === "open")).toBe(true);
    const volumes = body.data.map((o: { volumeM3: number }) => o.volumeM3);
    expect(volumes).toEqual([...volumes].sort((a, b) => b - a));
    expect(body.data[0]).toHaveProperty("customerName");
    expect(body.data[0].freightUsd).toBeCloseTo(body.data[0].volumeM3 * body.data[0].freightRateUsdPerM3, 1);
  });

  it("rejects sorting by an unknown column", async () => {
    const res = await api(ctx).get("/orders?sort=password");
    expect(res.statusCode).toBe(400);
  });

  it("searches by customer, product or reference", async () => {
    const res = await api(ctx).get("/orders?q=whisky&pageSize=50");
    expect(res.json().data.length).toBeGreaterThan(0);
    expect(res.json().data.every((o: { productName: string }) => /whisky/i.test(o.productName))).toBe(true);
  });

  it("creates an open order with the next reference", async () => {
    const res = await api(ctx, "commercial").post("/orders", newOrder);
    expect(res.statusCode).toBe(201);
    const order = res.json();
    expect(order.status).toBe("open");
    expect(order.reference).toMatch(/^CO-\d{2}-\d{5}$/);
    expect(order.customer.id).toBe(1);
    expect(order.activity[0].action).toBe("created");
  });

  it("validates the order", async () => {
    const res = await api(ctx, "commercial").post("/orders", { ...newOrder, laycanEnd: "2027-01-01", dischargePortId: 1 });
    expect(res.statusCode).toBe(400);
    expect(JSON.stringify(res.json().error.details)).toMatch(/Laycan end/);
  });

  it("does not let viewers create orders", async () => {
    expect((await api(ctx, "viewer").post("/orders", newOrder)).statusCode).toBe(403);
  });

  it("edits open orders only", async () => {
    const created = (await api(ctx, "planner").post("/orders", newOrder)).json();
    const res = await api(ctx, "planner").patch(`/orders/${created.id}`, { volumeM3: 3000 });
    expect(res.statusCode).toBe(200);
    expect(res.json().volumeM3).toBe(3000);

    const delivered = (await api(ctx).get("/orders?status=delivered&pageSize=1")).json().data[0];
    const blocked = await api(ctx, "planner").patch(`/orders/${delivered.id}`, { volumeM3: 10 });
    expect(blocked.statusCode).toBe(409);
  });

  it("cancels an order with a reason", async () => {
    const created = (await api(ctx, "commercial").post("/orders", newOrder)).json();
    const res = await api(ctx, "commercial").post(`/orders/${created.id}/cancel`, { reason: "Customer withdrew" });
    expect(res.json().status).toBe("cancelled");
    const again = await api(ctx, "commercial").post(`/orders/${created.id}/cancel`, { reason: "Again" });
    expect(again.statusCode).toBe(409);
  });

  it("returns 404 for a missing order", async () => {
    expect((await api(ctx).get("/orders/999999")).statusCode).toBe(404);
  });
});
