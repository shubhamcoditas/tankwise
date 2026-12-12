# [frontend-builder] A page past the last page shows the last 

- kandev task: `439d80e4-b4d4-474b-8954-165a016ecda4`
- now at: Frontend / Blocked (CREATED)
- created: 2026-12-12T10:58:08.47235Z · updated: 2026-12-12T10:58:08.47235Z
- sessions (one per station visit): 0

## Task description

# [frontend-builder] A page past the last page shows the last page that exists
**Features:** PR-4 (P1) · **PRD:** factory/prd/01-products-refresh.md#pr-4-page-past-the-last-page-p1 · **Wave:** 2 (P1) · **Depends on:** task 01 (Frontend): the Refresh button and the reload exist

## Context
The pager's page number lives in the URL (`useListState`, `page`). A link to a page that no longer exists (for
example `/products?page=50` after products were removed, or an old bookmark) shows an empty table although products
exist, and pressing Refresh does not change that. The page should move back to the last page that still exists.

This is the one P1 story of the module. It is built after the P0 stories (tasks 01 and 02). The Product Owner
recorded it as a decision (2026-12-12, factory/decisions.md): show the last page that exists, and with no results
at all show the usual empty state.

## Rules for this task
- When a list answer arrives and the page number in the URL is past the last page for that answer's `total`, move
  to the last page that exists, with the URL's `page` following (use the list state's page setter, which updates
  the URL in place, as the pager does).
- With a `total` of 0 the page number goes back to 1 (no `page` in the URL) and the page shows the empty state it
  shows today: "No matches" when filters are set, "Nothing here yet" otherwise. No error.
- The rule runs for every list answer of this page: a first load and a reload after Refresh.
- **Pitfall:** `useListQuery` uses `keepPreviousData`. While a new list loads, `query.data` is still the previous
  answer (`query.isPlaceholderData` is true), whose `total` belongs to another page, sort or filter. Do not act
  on placeholder data, or the page number would jump back while the user pages forward.
- The move must not loop and must not refetch more than the one request the new page needs.
- Only the Products page changes. Do not change `DataTable`, `useListState` or any other list page: the other
  list pages keep their behaviour. (Moving the rule into `useListState` for every page is out of scope.)
- No new Sunset component is needed. If you touch the page's markup, read `.claude/skills/sunset-ui/SKILL.md`
  first.

## Acceptance criteria (copied from the PRD; do not edit)
- AC-4.1 Given the user is on a page number past the last page (for example opened from an old link), when a load or reload returns a total that fits in 3 pages, then the list shows page 3 and the address bar's `page` is 3.
- AC-4.2 Given a reload returns a total of 0, when the page settles, then it shows the usual empty state ("No matches" when filters are set, "Nothing here yet" otherwise) and no error.

## Endpoints
| Resource | Method | Used for | Change |
|---|---|---|---|
| `/products` | GET | The list answer `{ data, total, page, pageSize }` gives the last page | none |

## Contract
`contracts/openapi.yaml`, operation **`listProducts`**, response `ProductList` (`total` is the filtered count,
`page`/`pageSize` echo the request). Fixtures include the empty page `contracts/examples/listProducts.200.empty.json`
and the boundary values in `listProducts.worst.json`. Do not change `contracts/`.

## Test approach
Follow the TDD skill: write each test first, see it fail, then build.

- **Unit (`apps/web/src/pages/products/ProductsPage.test.tsx`, new `describe("PR-4")`):**
  - AC-4.1, first load: start at `/products?page=50` with a mocked `total` that fits in 3 pages. The first answer is empty for page 50; check that a second `/api/products` call is made with `page=3`, that its rows are shown, and that the location's `page` is 3.
  - AC-4.1, reload: start on page 1, then let the next answer (after Refresh) report a `total` that fits in 1 page while the user is on page 3 (make the list small enough for the test); check the move to the last page and the URL.
  - AC-4.2: a `total` of 0 with filters set shows "No matches" and no error; with no filters it shows "Nothing here yet".
  - No extra requests: the move adds exactly one new `/api/products` call for the page it moves to.
  - No jump on placeholder data: change the page with the pager while the answer is pending and check the page number does not go back.
  - Page 3 of 3 or more does not move; page 1 does not move.
- **Regression:** `pnpm --filter @tankwise/web test` (all earlier tests pass unchanged), `pnpm typecheck`,
  `pnpm build`. Run `pnpm test` as well if Docker is running; if it is not, say so in the progress entry.
- **E2E (Tester, and task 04):** the browser test steps of PR-4 in `factory/features.json`.

## Likely files
- `apps/web/src/pages/products/ProductsPage.tsx` (the rule that moves the page number back)
- `apps/web/src/pages/products/ProductsPage.test.tsx` (extend)
- `factory/progress.md` (entry at the end of the turn)

## Definition of done
- [ ] Tests written first, all green · [ ] Typecheck and build clean (there is no lint script) · [ ] No change to other pages, to `GET /products` or to `contracts/` · [ ] Progress logged

