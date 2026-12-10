import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { mockApi, renderRoutes } from "@/test/render";
import { RequireAuth } from "./RequireAuth";

describe("RequireAuth", () => {
  it("sends a signed-out user to the login page", async () => {
    mockApi({});
    const { router } = renderRoutes(
      [
        { path: "/login", element: <p>Login screen</p> },
        { element: <RequireAuth />, children: [{ path: "/orders", element: <p>Orders</p> }] },
      ],
      "/orders",
    );
    expect(await screen.findByText("Login screen")).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.state).toEqual({ from: "/orders" });
    expect(screen.queryByText("Orders")).not.toBeInTheDocument();
  });
});
