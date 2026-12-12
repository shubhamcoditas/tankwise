# [frontend-builder] Refresh button and reload of the current list
**Features:** PR-1, PR-2 · **PRD:** factory/prd/01-products-refresh.md#pr-1-refresh-button-in-the-header, factory/prd/01-products-refresh.md#pr-2-reload-keeps-the-users-place · **Wave:** 1 (P0) · **Depends on:** nothing (first task of the module)

## Context
The Products page (`apps/web/src/pages/products/ProductsPage.tsx`) shows the product list in a `DataTable` from the
query `useProducts(list.query)`. Paging, search, sort and filters live in the URL (`useListState`). Nothing on the
page can reload the list today. Add a **Refresh** button to the page header that reruns the list query the page is
showing, with the rows kept on screen and the button disabled while the request is in flight.

This task does **not** add an error display: a failed reload is handled by task 02. If a reload fails in this task,
the page behaves as it does today (the rows stay, nothing is shown) and the button is enabled again.

## Rules for this task
- Read `.claude/skills/sunset-ui/SKILL.md` before changing the page. Only Sunset components (`Button`,
  `PageHeader` `actions` slot). No icon on the button, no `className`/`style` on a Sunset component, no other UI
  library. The button's variant is your choice: the other header actions (`New customer`, `New order`) use the
  default `Button`; follow the Sunset docs and record the choice with `sf decide` if it differs.
- Only the Products page changes. No other page gets a Refresh button. Do not change `DataTable`, `QueryState`,
  `apps/web/src/api/client.ts` or `apps/web/src/api/hooks.ts` unless a test you wrote first shows the page
  cannot meet an acceptance criterion without it (then record it with `sf decide`).
- Reload the page's own list query (the key `["products", list.query]`), by rerunning that query. Do not
  invalidate the `products` key prefix: `useAllProducts()` uses `["products", "all"]` for pickers and must not
  reload.
- One click sends exactly one `GET /api/products` request with the same query string as the request that filled
  the table. The URL does not change because of the click.
- Disabled state: use the list query's in-flight flag (`query.isFetching` is what the table's `loading` already
  uses). It is true during the first load and during any product-list request, which also covers PRD edge cases
  E5 (a filter changed during a reload) and E9 (Refresh during the first load).
- Rows stay on screen during the reload. `useListQuery` uses `keepPreviousData` and `DataTable` shows skeleton
  rows only when `loading && !rows`. Check this with a test; do not key skeleton rows or the empty state on a
  flag that is true during a reload.
- No success toast, no "last refreshed" text, no polling, no new URL parameter, no localStorage.

## Acceptance criteria (copied from the PRD; do not edit)
- AC-1.1 Given a signed-in user is on `/products` and the list has loaded, when the page is shown, then there is exactly one button whose accessible name is "Refresh" and it is visible in the page header.
- AC-1.2 Given the user is signed in as `viewer`, when the page is shown, then the Refresh button is shown; the same holds for `admin`, `planner`, `operations` and `commercial`.
- AC-1.3 Given the user is on another list page such as `/customers`, when the page is shown, then it has no new Refresh button (only the Products page changes).
- AC-2.1 Given the list has loaded, when the user presses Refresh, then one new `GET /products` request is made with the same query parameters (page, pageSize, q, sort, order, category, needsHeating, heatSensitive, coating) as the request that filled the table.
- AC-2.2 Given the user is on `/products?page=2&sort=name&order=desc` (a page that exists), when the user presses Refresh, then the address bar still shows `page=2`, `sort=name` and `order=desc` and no navigation to another page or route happens.
- AC-2.3 Given a product has been added or renamed on the server since the list loaded, when the user presses Refresh and the request succeeds, then the table shows the added or renamed product and the pager's total matches the new count.
- AC-2.4 Given the list shows rows, when the user presses Refresh and the request has not yet answered, then the rows that were on screen are still on screen, with the same row count, and no skeleton rows and no "Nothing here yet" / "No matches" message are shown.
- AC-2.5 Given the user presses Refresh, while the request is in progress, then the Refresh button is disabled (`disabled` attribute present) and still has the accessible name "Refresh".
- AC-2.6 Given a reload is in progress, when the user clicks Refresh again or presses Enter or Space on it, then no additional `GET /products` request is made (still exactly one new request in total for this click).
- AC-2.7 Given the reload has finished with success, then the Refresh button is enabled again.
- AC-2.8 Given the user presses Refresh and nothing changed on the server, when the request succeeds, then no toast, message or banner appears and the table shows the same rows.

## Endpoints
| Resource | Method | Used for | Change |
|---|---|---|---|
| `/products` | GET | The list shown on the page: query `page`, `pageSize`, `q`, `sort`, `order`, `category`, `needsHeating`, `heatSensitive`, `coating` | none (existing endpoint) |

## Contract
`contracts/openapi.yaml`, operation **`listProducts`** (published in Contracts; the request and response are the
existing ones, no change). Fixtures: `contracts/examples/listProducts.200.json`,
`listProducts.200.empty.json`, `listProducts.400.json`, `listProducts.401.json` and the break-ui
`listProducts.worst.json`. The page keeps using `apps/web/src/api/products.ts`; do not change `contracts/`.

## Test approach
Follow the TDD skill: write each test first, see it fail, then build.

- **Unit (new file `apps/web/src/pages/products/ProductsPage.test.tsx`, following `apps/web/src/pages/vessels/VesselsPage.test.tsx`):**
  `renderRoutes` and `mockApi` from `@/test/render`; sign in with `tokenStore.set("test-token")` and a
  `/auth/me` route. Query by role and accessible name only (`getByRole("button", { name: "Refresh" })`).
  - AC-1.1: exactly one "Refresh" button, in the page header.
  - AC-1.2: the button is rendered for `viewer`, `admin`, `planner`, `operations` and `commercial` (change the `role` in the `/auth/me` answer).
  - AC-1.3: `/customers` has no "Refresh" button (render `CustomersPage` the same way).
  - AC-2.1 and AC-2.2: with filters, sort and page 2 in the initial path, a click adds exactly one `/api/products` call whose query string equals the first call's; `router.state.location.search` is unchanged.
  - AC-2.3: change the mocked list between the two calls (two different answers to `/products`), click, and see the new row and total.
  - AC-2.4, AC-2.5: a controllable `fetch` that returns a promise the test resolves later. Click, and before resolving check the rows are still there with the same count, that no skeleton and no empty message is shown, and that the button has the `disabled` attribute and the name "Refresh".
  - AC-2.6: a second click and `Enter`/`Space` on the disabled button while pending; the call count rises by exactly one in total.
  - AC-2.7 and AC-2.8: after resolving, the button is enabled, the rows are the same, and no toast or banner text is present.
  - E9: the button is disabled during the first load (pending first request) and enabled once the rows are there.
- **Regression:** `pnpm --filter @tankwise/web test` (the 9 existing tests pass unchanged), `pnpm typecheck`,
  `pnpm build`. Run `pnpm test` as well if Docker is running (the API tests need PostgreSQL); if it is not,
  say so in the progress entry instead of reporting a pass.
- **E2E (Tester, and task 04):** the browser test steps of PR-1 and PR-2 in `factory/features.json`.

## Likely files
- `apps/web/src/pages/products/ProductsPage.tsx` (button in `PageHeader` `actions`, disabled state, reload)
- `apps/web/src/pages/products/ProductsPage.test.tsx` (new)
- `factory/progress.md` (entry at the end of the turn)

## Definition of done
- [ ] Tests written first, all green · [ ] Typecheck and build clean (there is no lint script) · [ ] No change to other pages, to `GET /products` or to `contracts/` · [ ] Progress logged
