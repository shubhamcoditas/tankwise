---
name: web-stack
description: Conventions for the web app stack (pnpm 10 workspace, TypeScript, React 19, Vite 7, React Router 7, TanStack Query 5, Vitest 4 + Testing Library, Playwright). Use when writing or testing any code in the web app. UI components come from the sunset-ui skill.
---
# Web stack conventions

Stack: pnpm 10 workspace, TypeScript strict, React 19, Vite 7, React Router 7, TanStack Query 5, Sunset UI
(load the `sunset-ui` skill first; it decides every visual question), Vitest 4 + Testing Library, Playwright.

## Workspace
- Run commands from the repo root with filters: `pnpm --filter <web-pkg> dev|test|build|typecheck`.
  Add deps with `pnpm --filter <web-pkg> add <dep>`; never `npm`/`yarn`, never commit a second lockfile.
- Shared types/schemas (Zod) live in the shared workspace package if there is one; import them, don't copy them.
- CI runs install, typecheck, test, build. All four must pass locally before you finish.

## Routing (React Router 7)
- One route table (`createBrowserRouter` or the existing route config); every route nested under the app shell
  layout (`<Outlet />`) so navigation and providers are shared. Add new screens there and to the nav menu.
- Protected routes: one auth guard/layout route that redirects to `/login` when there is no token; after login
  redirect back to the requested path. Unknown paths get a not-found route.
- Use `<Link>`/`useNavigate`, never `window.location` for in-app navigation. Read params with `useParams`.

## Data (TanStack Query 5)
- All HTTP goes through the one API client module (base URL from `import.meta.env.VITE_API_URL`, attaches the JWT,
  parses the error shape from the contract). Components never call `fetch` directly.
- One `QueryClient` in `main.tsx`. Query keys as arrays from a small key factory: `['projects', id]`.
- v5 API: `useQuery({ queryKey, queryFn })`, `isPending` (not `isLoading` for first load), `useMutation` with
  `onSuccess: () => queryClient.invalidateQueries({ queryKey: [...] })`. `gcTime`, not `cacheTime`.
- Render all four states with Sunset components: pending, error (with retry), empty, success.
- Mutations: disable the submit button while `isPending`; map API 400 validation details onto form fields.

## React 19
- Function components, hooks only. `ref` is a normal prop (no `forwardRef` needed for new code).
- No `useEffect` for data fetching or derived state. Keys on lists are stable ids, never indexes.
- Forms: controlled inputs or form actions as the existing screens do; validate with the shared Zod schema
  client-side, but always display the server's validation errors too.

## Vite 7
- Env vars must start with `VITE_`; document them in `.env.example`. Dev proxy `/api` to the API in `vite.config.ts`
  if the app uses relative URLs. Do not commit `.env`.

## Tests
- Vitest 4 + Testing Library + `@testing-library/user-event`, environment `jsdom`. Wrap renders in a
  `renderWithProviders` (QueryClient with `retry: false`, MemoryRouter, `SunsetProvider`; needed for dialogs, menus, selects, toasts).
- Mock HTTP at the network boundary (MSW handlers fed from `contracts/examples/`), not by mocking hooks.
- Query by role/label (see `sunset-ui`). One test per acceptance criterion plus error and empty states.
- Playwright: headless, `baseURL` from config, `page.getByRole(...)`; the integration run uses the real API + DB.
