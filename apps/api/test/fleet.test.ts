import { describe, expect, it } from "vitest";
import { api, useApp } from "./helpers.js";

describe("vessels and tanks", () => {
  const ctx = useApp();

  it("lists the fleet with tank totals", async () => {
    const body = (await api(ctx).get("/vessels?pageSize=50")).json();
    expect(body.total).toBe(12);
    const v1 = body.data.find((v: { id: string }) => v.id === "V1");
    expect(v1.tankCount).toBe(16);
    expect(v1.totalCapacityM3).toBeGreaterThan(10_000);
  });

  it("returns tanks with neighbours and previous cargo", async () => {
    const tanks = (await api(ctx).get("/vessels/V1/tanks")).json();
    expect(tanks).toHaveLength(16);
    const t = tanks.find((x: { id: string }) => x.id === "V1-3P");
    // Row 3 port shares walls with 3S, 2P and 4P.
    expect(t.adjacentTankIds.sort()).toEqual(["V1-2P", "V1-3S", "V1-4P"]);
    expect(t.lastCargo).toHaveProperty("categoryCode");
  });

  it("every historical load respects coating and heating", async () => {
    for (const vesselId of ["V1", "V2", "V3", "V4", "V5"]) {
      const tanks = (await api(ctx).get(`/vessels/${vesselId}/tanks`)).json();
      for (const t of tanks.slice(0, 4)) {
        const detail = (await api(ctx).get(`/tanks/${t.id}`)).json();
        for (const h of detail.history.slice(0, 5)) {
          const product = (await api(ctx).get(`/products/${(await api(ctx).get(`/orders/${h.cargoOrderId}`)).json().productId}`)).json();
          expect(product.allowedCoatings).toContain(t.coatingCode);
          if (product.needsHeating) expect(t.heatingAvailable).toBe(true);
        }
      }
    }
  }, 90_000);

  it("takes a tank out of service only with a reason", async () => {
    const noReason = await api(ctx, "ops").patch("/tanks/V3-2S", { inService: false });
    expect(noReason.statusCode).toBe(400);
    const res = await api(ctx, "ops").patch("/tanks/V3-2S", { inService: false, outOfServiceReason: "Valve repair" });
    expect(res.json()).toMatchObject({ inService: false, outOfServiceReason: "Valve repair" });
    const back = await api(ctx, "ops").patch("/tanks/V3-2S", { inService: true });
    expect(back.json()).toMatchObject({ inService: true, outOfServiceReason: null });
  });

  it("does not let commercial users change tanks", async () => {
    expect((await api(ctx, "commercial").patch("/tanks/V3-2S", { inService: true })).statusCode).toBe(403);
  });

  it("returns 404 for an unknown vessel", async () => {
    expect((await api(ctx).get("/vessels/V99")).statusCode).toBe(404);
  });
});
