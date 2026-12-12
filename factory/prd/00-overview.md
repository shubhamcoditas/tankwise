# PRD overview: Refresh button on the Products page

Status: approved (Product Owner, no human in session) · Version: 1.0 · Date: 2026-12-12

## 1. Scope in one paragraph

A **Refresh** button in the header of `/products` reloads the product list the user is looking at, without a
browser reload. While it reloads, the button is disabled and the rows already on screen stay. If the reload
fails, the page shows an error in the app's failed-load form and the button works again. Nothing else changes.

## 2. Module map

| Module | PRD | Stories | Lane | Release |
|---|---|---|---|---|
| `products-refresh` | `factory/prd/01-products-refresh.md` | PR-1, PR-2, PR-3 (P0); PR-4 (P1) | frontend only | MVP = PR-1 to PR-3; PR-4 after |

There is one module because the change touches one page and no API.

## 3. Dependencies between modules

- `products-refresh` depends on the existing Products page (`apps/web/src/pages/products/ProductsPage.tsx`),
  the existing list hook (`apps/web/src/api/products.ts` → `GET /products`), the shared `DataTable`, and
  Sunset UI (`Button`, `PageHeader`, and the error or alert component).
- Nothing depends on `products-refresh`.
- **No backend module and no contract change.** `GET /products` is used as it is.

## 4. Release slice

| Slice | Content | Status |
|---|---|---|
| MVP | PR-1 Refresh button in the header · PR-2 reload keeps the user's place and the rows on screen · PR-3 failed reload shows the error and the button recovers | Planned |
| Fast follow | PR-4 the page moves back to the last page that still exists (P1) | Planned after MVP |
| Later (P2, not built) | "Last refreshed" time · the same Refresh action on other list pages | Recorded |

## 5. Risks

| Risk | Where it is handled |
|---|---|
| The task says a failed reload shows the error "the same way it does today", but the Products page shows nothing today for a failed load (empty table with headers, checked with a throwaway test) | Decision recorded in `factory/decisions.md`: use the app's failed-load wording and action in the list card, keep the rows. PR-1 risks, section 12 |
| The builder disables the button or shows skeletons from a flag that is also true on a first load, which empties the table during a reload | R3 and R4; AC-2.4, AC-2.5 |
| The browser shows the error later than a unit test because the app retries server errors | Section 10 notes for the Planner |
| The test helper `mockApi()` cannot answer with an error | Section 10 notes for the Planner |
| Sunset rules: no restyling, no icon on a text button, layout only through Sunset components | Section 9 of the module PRD |

## 6. Existing behaviour that must keep working

Checked on 2026-12-12 on branch `feature/refresh-button-on-th-hhq`:

- Web tests: 4 files, 9 tests, all pass (`pnpm --filter @tankwise/web test`). Typecheck passes.
- API tests need PostgreSQL through Docker. Docker was not running in this session, so they were not run here;
  they do not touch this feature. CI runs them (`.github/workflows/ci.yml`).
- No existing test covers `ProductsPage`, so no existing test has to change. New tests are added next to the page
  or in a new `ProductsPage.test.tsx`, following `apps/web/src/pages/vessels/VesselsPage.test.tsx`.
- The API suite, the product detail page, the pickers that use `useAllProducts()` and the reference lists are not
  changed by this feature.

## 7. Commands found (for the next stations)

Found in the root `package.json`, `apps/web/package.json`, `apps/api/package.json`, `.github/workflows/ci.yml`
and `README.md`. CI runs, in this order: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`,
`pnpm build`.

| Command | What it does |
|---|---|
| `pnpm install --frozen-lockfile` | Install (needs the token for the Sunset UI registry in `~/.npmrc`) |
| `pnpm db:up` then `pnpm db:reset` | Start PostgreSQL 17 in Docker, migrate and seed |
| `pnpm test` | All tests: API (needs the database and `TEST_DATABASE_URL`) and web |
| `pnpm --filter @tankwise/web test` | Web tests only (Vitest, no database needed) |
| `pnpm --filter @tankwise/web exec vitest run <file>` | One web test file |
| `pnpm typecheck` | TypeScript check for both apps |
| `pnpm build` | Production builds |
| `pnpm dev` | API on http://localhost:4000, web app on http://localhost:5173 |
| `./init.sh` | Install and start the database; `START_SERVER=1 ./init.sh` also starts the dev server |

There is no lint script in either package and no ESLint config in the repo. Playwright is not installed as a
project dependency.
