# [integration] products-refresh e2e against the real API

- kandev task: `0e38bdf0-bc10-4451-bc1e-ebf0fe6b508e`
- now at: Frontend / Blocked (CREATED)
- created: 2026-12-12T10:58:10.834257Z · updated: 2026-12-12T10:58:10.834257Z
- sessions (one per station visit): 0

## Task description

# [integration] products-refresh e2e against the real API
**Features:** PR-1, PR-2, PR-3, PR-4 · **PRD:** factory/prd/01-products-refresh.md · **Wave:** 3 (integration) · **Depends on:** tasks 01, 02 and 03 (Frontend) are merged

## Context
Tasks 01 to 03 are checked with component tests against a mocked fetch. This task checks the feature as a person
uses it: a real browser, the real API on http://localhost:4000 and the seeded PostgreSQL database, with mocks off.
It is the only task of this module that adds a dependency.

Playwright is not installed in the repo. The factory contract asks for one integration task per module that runs
the Frontend Playwright suite against the real backend, so this task installs it (decision of 2026-12-12 in
`factory/decisions.md`).

## Rules for this task
- Read `.claude/skills/playwright-e2e/SKILL.md` first and follow it: config at the repo root, `headless: true`,
  `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `webServer` boots the app, one `test()` per
  acceptance criterion named `AC-<story>-<n>: …`, locators by role and label only, web-first assertions, no
  `waitForTimeout`.
- Add `@playwright/test` as a devDependency of the **root** package and commit the changed `pnpm-lock.yaml`
  (`pnpm add -D -w @playwright/test`). Do not add it inside `apps/web`: `pnpm --filter @tankwise/web test` must
  stay a fast suite with no browser. Do not change any other dependency.
- Install the browser with `npx playwright install chromium` before the first run. If the browser download fails
  in your session (no network access), say so in the progress entry and send the task back with
  `sf back` naming what is missing; do not report the suite as passed.
- Location: `e2e/products-refresh/refresh.spec.ts` (one file is enough). `test-results/` and `playwright-report/`
  are already ignored by `.gitignore`; nothing from a run is committed.
- Do not wire the suite into `.github/workflows/ci.yml` in this task (decision of 2026-12-12). Do not change
  the app code unless a browser test shows that a criterion is not met; if it does, write the failing test,
  fix the page in the smallest way, and keep every other test green.
- The suite must not change the app's behaviour: no test hooks in production code, no `data-testid` added to
  reach an element that has a role or a label.

## Boot for the run
1. Docker must be running (PostgreSQL 17 through `docker-compose.yml`).
2. `pnpm db:up`, `pnpm db:reset` (migrate and seed).
3. `pnpm dev`: API on http://localhost:4000, web app on http://localhost:5173 (`/api` is proxied by Vite).
4. `npx playwright test --reporter=list,json --output=test-results`.

Sign in once and reuse the session (`storageState`): `planner@tankwise.test`, password `tankwise`
(`README.md` lists the seeded users and their roles).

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
- AC-3.1 Given the list has loaded, when the user presses Refresh and `GET /products` answers with an error (for example HTTP 500), then the page shows the title "Couldn't load this page".
- AC-3.2 Given AC-3.1, then the error also shows the server's error message from the response body (`error.message`), and no other error text replaces it.
- AC-3.3 Given AC-3.1, then there is a button with the accessible name "Try again", and pressing it sends a new `GET /products` request for the same list.
- AC-3.4 Given AC-3.1, then the Refresh button is enabled again.
- AC-3.5 Given AC-3.1, then the rows that were on screen before the click are still on screen.
- AC-3.6 Given an error from a failed reload is showing, when a later reload (by Refresh or "Try again") succeeds, then the error is no longer shown and the table shows the new list.
- AC-3.7 Given the user opens `/products`
… [truncated 4028 chars]
