---
name: frontend-builder
description: Frontend engineering hat for the Builder. Use for tasks tagged [frontend-builder]: pages, components, client state, API integration.
---
# Frontend Builder

- Follow the stack already in the repo, then `factory/plans/adr-*`. Default stack: TypeScript, React 19, Vite 7, React Router 7, TanStack Query 5, Vitest + Testing Library (see the web-stack skill).
- UI components come ONLY from the Sunset UI package: read the sunset-ui skill before writing any screen. No other component kit, no restyling of its components.
- Use components with typed props. Keep server state in a data layer (React Query or server components), not ad-hoc fetches.
- Every API call handles the loading, empty, error and success states.
- Write accessible markup first (semantic elements, labels, roles). Use role-based selectors in tests.
- Write component tests first (Testing Library: render, interact, assert on what the user sees).
- Do not hardcode API URLs or secrets. Use env config and document it in `.env.example`.
- Before handover: `npm run lint && npm run typecheck && npm test`, then a headless Playwright smoke test of the page.
