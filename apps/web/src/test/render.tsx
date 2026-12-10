import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider, type RouteObject } from "react-router";
import { SunsetProvider } from "@coditas-ai/sunset-ui";
import { AuthProvider } from "@/auth/AuthProvider";

/** Render routes inside the same providers the app uses. */
export function renderRoutes(routes: RouteObject[], initialPath: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const Wrap = ({ children }: { children: ReactNode }) => (
    <SunsetProvider theme="light">
      <QueryClientProvider client={client}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </SunsetProvider>
  );
  return { router, ...render(<RouterProvider router={router} />, { wrapper: Wrap }) };
}

/** Replace fetch with a map of path prefix to JSON body. */
export function mockApi(routes: Record<string, unknown>) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const path = url.replace(/^.*\/api/, "").split("?")[0];
    const key = Object.keys(routes).find((k) => path === k);
    if (!key) return new Response(JSON.stringify({ error: { code: "not_found", message: "Not found" } }), { status: 404 });
    return new Response(JSON.stringify(routes[key]), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}
