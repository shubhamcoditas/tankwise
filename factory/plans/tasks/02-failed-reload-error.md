# [frontend-builder] A failed reload shows the error and Refresh recovers
**Features:** PR-3 · **PRD:** factory/prd/01-products-refresh.md#pr-3-a-failed-reload · **Wave:** 1 (P0) · **Depends on:** task 01 (Frontend): the Refresh button and the reload exist

## Context
Today a failed load of `/products` shows an empty table with only column headers. The page has no visible failed-load
state. Other pages show a failed load through `apps/web/src/components/QueryState.tsx`: the title
"Couldn't load this page", the error's message and a "Try again" button.

Add that failed-load display to the Products list, **inside the list card above the table**, so it works both when
a reload fails (rows are on screen and must stay) and when the first load fails (no rows). This also covers the
Product Owner's decision that a failed reload and a failed first load look the same (PRD R9).

## Rules for this task
- Read `.claude/skills/sunset-ui/SKILL.md` before changing the page. Build the error block from Sunset components:
  a destructive `Alert` (title, description) with a secondary `Button` "Try again" is the expected shape; use the
  installed package's docs (`llms.txt`, `agents/components/<name>.md`) to pick the components. If Sunset has no
  fit, compose from Sunset components and record it with `sf decide`; never restyle.
- Text is fixed: title `Couldn't load this page`; description = the server's `error.message` from the response
  body, or `Something went wrong.` when the error gave none; button `Try again`.
- The error block reads the list query's error (`query.isError`, `query.error` on the same query the Refresh
  button uses). "Try again" reruns the same list query (same parameters) exactly like Refresh.
- The block is announced when it appears (alert role: the Sunset component's own semantics if it has them,
  otherwise through a documented prop or wrapper; do not hand-roll ARIA on Sunset internals).
- The rows that were on screen before the failed reload stay on screen, below the error.
- The Refresh button is enabled again after the failure, and the error disappears when a later reload succeeds
  (AC-3.6) or when the user changes the page, sort or a filter (a new query).
- E3: a response body that is not JSON makes the API client throw an error that is not `ApiError` (a parser
  error with technical text). For an error that is not the app's `ApiError`, show the plain fallback line
  `Something went wrong.`, never the parser's message. Do this in the error block; do not change
  `apps/web/src/api/client.ts` (it is shared by every page).
- E4: a 401 keeps the existing behaviour (the token is cleared and the user is sent to sign in; no error block).
  The client already does this; do not add special handling.
- Only the Products page changes. Do not edit `QueryState.tsx` or `DataTable.tsx` for this task: other pages use
  them and must behave exactly as today. Put the error block in the Products page folder (for example
  `apps/web/src/pages/products/ListLoadError.tsx`) or inside `ProductsPage.tsx`.
- The app's `QueryClient` retries server (5xx) and network errors twice more before the error shows; the test
  helper's client does not retry (`retry: false`). Do not change retry settings.

## Acceptance criteria (copied from the PRD; do not edit)
- AC-3.1 Given the list has loaded, when the user presses Refresh and `GET /products` answers with an error (for example HTTP 500), then the page shows the title "Couldn't load this page".
- AC-3.2 Given AC-3.1, then the error also shows the server's error message from the response body (`error.message`), and no other error text replaces it.
- AC-3.3 Given AC-3.1, then there is a button with the accessible name "Try again", and pressing it sends a new `GET /products` request for the same list.
- AC-3.4 Given AC-3.1, then the Refresh button is enabled again.
- AC-3.5 Given AC-3.1, then the rows that were on screen before the click are still on screen.
- AC-3.6 Given an error from a failed reload is showing, when a later reload (by Refresh or "Try again") succeeds, then the error is no longer shown and the table shows the new list.
- AC-3.7 Given the user opens `/products` and the first `GET /products` fails, when the page settles, then it shows the same error (title "Couldn't load this page", the server's message, "Try again") instead of an empty table with only column headers.

## Endpoints
| Resource | Method | Used for | Change |
|---|---|---|---|
| `/products` | GET | The list shown on the page; here its error answers: `{ error: { code, message, details? } }` with 5xx, 4xx, or a body that is not JSON | none |

## Contract
`contracts/openapi.yaml`, operation **`listProducts`**, error shape `Error` (`401` in
`contracts/examples/listProducts.401.json`, `400` in `listProducts.400.json`). The contract defines no `5xx`
body and no non-JSON body (the API's error handler answers `{ error: { code, message } }` even for a 500); the
task's fallback for a non-JSON body is client-side, as the PRD decided. Do not change `contracts/`.

## Test approach
Follow the TDD skill: write each test first, see it fail, then build.

- **Test helper.** `mockApi()` in `apps/web/src/test/render.tsx` answers 200 or 404 only. Add a small, optional way
  for a test to answer a route with a status and body, or to control when and how a route answers, **without
  changing what it does today** for the three existing test files (they must pass unchanged). Do not edit those
  test files. If a change to `render.tsx` would be larger than a few lines, write the controllable fetch inside
  `ProductsPage.test.tsx` instead.
- **Unit (`apps/web/src/pages/products/ProductsPage.test.tsx`, new `describe("PR-3")`):**
  - AC-3.1 to AC-3.5: load the list, make `/products` answer 500 with `{ error: { code: "internal", message: "Database is unavailable" } }`, click Refresh, wait for the error. Check the title, the message text, a "Try again" button, that Refresh is enabled, and that the rows are still in the table.
  - AC-3.3: click "Try again" and check one new `/api/products` call with the same query string as before.
  - AC-3.6: with the error showing, let the next answer succeed (Refresh, then again with "Try again") and check the error is gone and the new list is in the table.
  - AC-3.7: fail the first answer and check the error block replaces the empty table (no rows, title and message present).
  - E3: answer 502 with an HTML or empty body and check the description is `Something went wrong.` and that no text contains "JSON" or "Unexpected token".
  - E4: answer 401 and check no error block is shown.
  - The error block has an alert role and is found by role (`getByRole("alert")`); if Sunset's component gives it another announced role, use the role it gives and note it.
- **Regression:** `pnpm --filter @tankwise/web test` (all tests from task 01 and the 9 existing ones pass unchanged), `pnpm typecheck`, `pnpm build`. Run `pnpm test` as well if Docker is running; if it is not, say so in the progress entry.
- **E2E (Tester, and task 04):** the browser test steps of PR-3 in `factory/features.json`. In a browser the error shows after the app's retries (a few seconds after the failure), not at once.

## Likely files
- `apps/web/src/pages/products/ProductsPage.tsx` (error block in the list card, above the table)
- `apps/web/src/pages/products/ListLoadError.tsx` (new, if the block is its own component)
- `apps/web/src/pages/products/ProductsPage.test.tsx` (extend)
- `apps/web/src/test/render.tsx` (only if a small optional hook for error answers is added)
- `factory/progress.md` (entry at the end of the turn)

## Definition of done
- [ ] Tests written first, all green · [ ] Typecheck and build clean (there is no lint script) · [ ] No change to other pages, to `QueryState`, to `DataTable`, to `GET /products` or to `contracts/` · [ ] Progress logged
