import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { tokenStore } from "@/api/client";
import { mockApi, renderRoutes } from "@/test/render";
import { VesselsPage } from "./VesselsPage";

const user = { id: "u1", email: "planner@tankwise.test", name: "Pat Planner", role: "planner" };

describe("VesselsPage", () => {
  it("lists vessels from the API", async () => {
    tokenStore.set("test-token");
    const calls = mockApi({
      "/auth/me": user,
      "/vessels": {
        data: [
          { id: "V1", name: "Saltmarsh Heron", imo: "9498832", flag: "Norway", status: "active", yearBuilt: 2010, dwt: 20200, tankCount: 16, totalCapacityM3: 17580, tanksOutOfService: 0, homePortName: "Amsterdam", currentVoyage: { id: "38", voyageNumber: "V1-2026-18" } },
        ],
        page: 1,
        pageSize: 25,
        total: 1,
      },
    });
    renderRoutes([{ path: "/vessels", element: <VesselsPage /> }], "/vessels");
    expect(await screen.findByText("Saltmarsh Heron")).toBeInTheDocument();
    expect(screen.getByText("17,580 m³")).toBeInTheDocument();
    expect(calls.some((c) => c.includes("/api/vessels"))).toBe(true);
  });
});
