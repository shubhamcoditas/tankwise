# PRD: Refresh button on the Products page

Status: approved (Product Owner, no human in session) · Owner: Product Owner · Version: 1.0 · Date: 2026-12-12
Module: `products-refresh` · Lanes: **frontend only** (no [backend] requirement)

Every requirement below is tagged **[frontend]** or **[backend]**. There is no [backend] requirement:
the list endpoint (`GET /products`) already exists and does not change.

## 1. Problem and context

The Products page (`/products`) shows every product the company carries in a paged, sortable, filterable table.
People who plan and manage cargo keep the page open all day. Today the table only reloads when they change a
filter, a sort or a page, or when they reload the whole app in the browser. Products are added and corrected
elsewhere in the company, so a tab left open goes stale and the only way to be sure is a full browser reload,
which throws away the place they were at (page, filters, search).

The fix is small: a **Refresh** action in the page header that reloads the list the user is looking at, without
a browser reload and without losing the rows already on screen.

What exists today (read from the code and checked with a throwaway test on 2026-12-12):

- `apps/web/src/pages/products/ProductsPage.tsx` fetches the list with `useProducts(list.query)` and shows it in
  the shared `DataTable`. Paging, search, sort and filters live in the URL (`useListState`).
- While a new list is loading, the table keeps the previous rows on screen (`keepPreviousData`).
- The page has **no visible failed-load state**: when `GET /products` fails, the user sees an empty table with
  only its column headers. Other pages show a failed load as a titled error with a retry button
  (`components/QueryState.tsx`: "Couldn't load this page", the error message, "Try again").
- Nothing on the page can trigger a reload: no button, no keyboard shortcut, no polling.

## 2. Users and personas

| Persona | What they need from this page | How they use Refresh |
|---|---|---|
| Planner (`planner`) | The right product and its handling needs when placing cargo on a voyage | Keeps `/products` open and presses Refresh before picking a product |
| Operations (`operations`) | Coating and heating needs for tank planning | Refreshes before planning a tank load |
| Commercial (`commercial`) | Product names and UN numbers while writing up an order | Refreshes when a customer asks about a new product |
| Admin (`admin`), Viewer (`viewer`) | The same list, read only | Same button; the list is read only for every role |

Every signed-in role can open `/products` today, so the Refresh button is shown to every signed-in role. No role
check is added or removed.

## 3. Goals / Non-goals

### Goals
1. A user on `/products` can reload the product list with one click, without reloading the app in the browser. **[frontend]**
2. While the list reloads, the rows already on screen stay where they are, and the user cannot start a second reload. **[frontend]**
3. When a reload fails, the user sees why, in the same form as a failed load elsewhere in the app, and can try again. **[frontend]**
4. No existing test or behaviour changes apart from the items in this document. **[frontend]**

### Non-goals
| Not in this release | Why |
|---|---|
| Automatic refresh (polling, refresh on window focus, live updates) | The request is a button the user controls. `refetchOnWindowFocus` stays off. |
| Refresh buttons on other pages (Orders, Customers, Vessels…) | The request names the Products page. Other pages may follow later. |
| A success message, a "last refreshed" time, or a changed-at column | "Nothing else changes." No feedback is added after a successful refresh. |
| Refetching other data on the page (category and coating reference lists, the all-products list used by pickers) | Only the product list the user is looking at is reloaded. |
| Any change to the API, the database, the product fields or the product detail page | `GET /products` already returns everything the list shows. |
| Export, bulk actions, column settings | Not requested. |

## 4. User stories

| ID | As a… | I want… | So that… | Priority (MoSCoW) | Lane |
|----|-------|---------|----------|-------------------|------|
| PR-1 | planner who keeps the Products page open | a Refresh button in the page header | I can reload the list without reloading the whole app | Must (P0) | [frontend] |
| PR-2 | user with a search, filters, a sort or a page number set | Refresh to reload exactly what I am looking at and to leave the rows on screen while it reloads | I do not lose my place and the table does not flash or empty | Must (P0) | [frontend] |
| PR-3 | user whose reload fails | to see that it failed, why, and to have the Refresh button work again | I know the list may be out of date and can try again | Must (P0) | [frontend] |
| PR-4 | user on a late page | the page to move back to the last page that still exists when a refresh leaves fewer results | I am not left looking at an empty page while products exist | Could have (P1) | [frontend] |

## 5. Requirements (P0 / P1 / P2)

### P0

| ID | Requirement | Lane |
|---|---|---|
| R1 | The Products page header shows a button with the accessible name **"Refresh"**. It is a Sunset `Button` in the `PageHeader` `actions` slot, the same place Customers and Orders put their page action. It is a text button with no icon, and it is shown to every signed-in role. | [frontend] |
| R2 | Pressing Refresh sends a new `GET /products` request for the list currently shown: same page, page size, search text, filters and sort. The URL does not change because of the click. | [frontend] |
| R3 | From the click until the request has finished (success or failure, including the app's built-in retries for server and network errors), the Refresh button is disabled: it cannot be clicked or activated from the keyboard, and it still has the name "Refresh". | [frontend] |
| R4 | While the reload is in progress, the rows already on screen stay on screen in the same order. They are not replaced by skeleton rows, an empty state or a blank table. When the new list arrives, the table, the pager and the result count show the new list. | [frontend] |
| R5 | One click starts exactly one `GET /products` request. A click while the button is disabled starts nothing. | [frontend] |
| R6 | When the reload fails, the page shows an error in the list card, above the table, with the app's failed-load wording: the title **"Couldn't load this page"**, the server's error message, and a secondary button **"Try again"** that reloads the list again. The error is announced to screen readers when it appears (alert role). | [frontend] |
| R7 | After a failed reload the Refresh button is enabled again, and the rows that were on screen before the click are still on screen. | [frontend] |
| R8 | After a successful reload, any error shown by an earlier failed reload is removed. | [frontend] |
| R9 | A failed **first** load of `/products` shows the same error (R6) in place of today's silent empty table. | [frontend] |

### P1

| ID | Requirement | Lane |
|---|---|---|
| R10 | If a reload returns fewer pages than the page number the user is on, the list shows the last page that still exists (and the URL's `page` follows). With no results at all, the page shows the usual empty state. | [frontend] |

### P2 (recorded, not built)

| ID | Idea | Lane |
|---|---|---|
| R11 | A "last refreshed at" time in the header | [frontend] |
| R12 | The same Refresh action on the other list pages, as one shared pattern | [frontend] |

## 6. Acceptance criteria (Given / When / Then)

### PR-1 Refresh button in the header
- **AC-1.1 [frontend] (R1)** Given a signed-in user is on `/products` and the list has loaded, when the page is shown, then there is exactly one button whose accessible name is "Refresh" and it is visible in the page header.
- **AC-1.2 [frontend] (R1)** Given the user is signed in as `viewer`, when the page is shown, then the Refresh button is shown; the same holds for `admin`, `planner`, `operations` and `commercial`.
- **AC-1.3 [frontend]** Given the user is on another list page such as `/customers`, when the page is shown, then it has no new Refresh button (only the Products page changes).

### PR-2 Reload keeps the user's place
- **AC-2.1 [frontend] (R2)** Given the list has loaded, when the user presses Refresh, then one new `GET /products` request is made with the same query parameters (page, pageSize, q, sort, order, category, needsHeating, heatSensitive, coating) as the request that filled the table.
- **AC-2.2 [frontend] (R2)** Given the user is on `/products?page=2&sort=name&order=desc` (a page that exists), when the user presses Refresh, then the address bar still shows `page=2`, `sort=name` and `order=desc` and no navigation to another page or route happens.
- **AC-2.3 [frontend] (R2)** Given a product has been added or renamed on the server since the list loaded, when the user presses Refresh and the request succeeds, then the table shows the added or renamed product and the pager's total matches the new count.
- **AC-2.4 [frontend] (R4)** Given the list shows rows, when the user presses Refresh and the request has not yet answered, then the rows that were on screen are still on screen, with the same row count, and no skeleton rows and no "Nothing here yet" / "No matches" message are shown.
- **AC-2.5 [frontend] (R3)** Given the user presses Refresh, while the request is in progress, then the Refresh button is disabled (`disabled` attribute present) and still has the accessible name "Refresh".
- **AC-2.6 [frontend] (R3, R5)** Given a reload is in progress, when the user clicks Refresh again or presses Enter or Space on it, then no additional `GET /products` request is made (still exactly one new request in total for this click).
- **AC-2.7 [frontend] (R3)** Given the reload has finished with success, then the Refresh button is enabled again.
- **AC-2.8 [frontend]** Given the user presses Refresh and nothing changed on the server, when the request succeeds, then no toast, message or banner appears and the table shows the same rows.

### PR-3 A failed reload
- **AC-3.1 [frontend] (R6)** Given the list has loaded, when the user presses Refresh and `GET /products` answers with an error (for example HTTP 500), then the page shows the title "Couldn't load this page".
- **AC-3.2 [frontend] (R6)** Given AC-3.1, then the error also shows the server's error message from the response body (`error.message`), and no other error text replaces it.
- **AC-3.3 [frontend] (R6)** Given AC-3.1, then there is a button with the accessible name "Try again", and pressing it sends a new `GET /products` request for the same list.
- **AC-3.4 [frontend] (R7)** Given AC-3.1, then the Refresh button is enabled again.
- **AC-3.5 [frontend] (R7)** Given AC-3.1, then the rows that were on screen before the click are still on screen.
- **AC-3.6 [frontend] (R8)** Given an error from a failed reload is showing, when a later reload (by Refresh or "Try again") succeeds, then the error is no longer shown and the table shows the new list.
- **AC-3.7 [frontend] (R9)** Given the user opens `/products` and the first `GET /products` fails, when the page settles, then it shows the same error (title "Couldn't load this page", the server's message, "Try again") instead of an empty table with only column headers.

### PR-4 Page past the last page (P1)
- **AC-4.1 [frontend] (R10)** Given the user is on a page number past the last page (for example opened from an old link), when a load or reload returns a total that fits in 3 pages, then the list shows page 3 and the address bar's `page` is 3.
- **AC-4.2 [frontend] (R10)** Given a reload returns a total of 0, when the page settles, then it shows the usual empty state ("No matches" when filters are set, "Nothing here yet" otherwise) and no error.

## 7. Edge cases and error states

| # | Case | Expected | Lane |
|---|---|---|---|
| E1 | Server error (5xx) or no answer on Refresh | The app's existing retry rule runs first (up to 3 attempts for server and network errors); the button stays disabled throughout; after the last failure the error in R6 shows | [frontend] |
| E2 | Error the app does not retry (4xx other than 401) | Error in R6 shows at once | [frontend] |
| E3 | Error response without a usable message (empty or non-JSON body, for example from a proxy) | Title "Couldn't load this page" with the app's plain fallback line ("Something went wrong."), never raw technical text such as a JSON parse error | [frontend] |
| E4 | 401 on Refresh | Existing behaviour for any request: the token is cleared and the user is sent to sign in. No error block. | [frontend] |
| E5 | The user changes a filter, search, sort or page while a Refresh is in progress | The page behaves as it does today for that change (the new list loads with the previous rows kept on screen). The Refresh button is disabled while any product-list request is in flight and enabled when it is over | [frontend] |
| E6 | Two quick clicks on Refresh | One request (R5) | [frontend] |
| E7 | Refresh with filters that match nothing | The table shows the empty state as today ("No matches"); no error | [frontend] |
| E8 | The user leaves the page while a Refresh is in progress | No error and no effect on the next page | [frontend] |
| E9 | Refresh while the list is still on its first load | The button is disabled until that load has finished, then enabled | [frontend] |
| E10 | Network error (API stopped) | Same as E1: error block after the retries, rows kept, button enabled | [frontend] |

## 8. Non-functional requirements (performance, security, privacy, accessibility, i18n)

| Area | Requirement | Lane |
|---|---|---|
| Performance | Refresh adds one `GET /products` request per click and no other request. The list is not re-fetched on a timer. The table is not emptied or re-skeletonled during the reload, so the page does not flicker or change height. | [frontend] |
| Security | The request is the same signed-in `GET /products` the page already makes, with the user's token. No new endpoint, no new permission. Every role that can see the page can refresh it. | [frontend] |
| Privacy | No new data leaves the browser: the request carries only the list filters already in the URL. | [frontend] |
| Accessibility | The button is a real button with a stable accessible name ("Refresh"). While disabled it keeps that name and cannot receive an activation. The error block is announced when it appears (alert role), reads its title and message in words, and its "Try again" button is reachable by keyboard. Status is not shown by colour alone. | [frontend] |
| Internationalisation | The copy is fixed English text, matching the rest of the app (no i18n layer exists). | [frontend] |
| Compatibility | The page keeps working in the browser sizes and keyboard flow it supports today; the header action wraps under the title on narrow widths as Sunset's `PageHeader` does for its other pages. | [frontend] |
| Existing tests | Every existing test passes unchanged. None is deleted, skipped or loosened. | [frontend] |

## 9. UI / UX notes (screens, states, copy)

**Where.** The button sits in the `actions` slot of the Products `PageHeader`, on the right of the title
"Products", the same slot as "New customer" on Customers and "New order" on Orders. It stays visible whatever
the list below shows: loading, rows, empty state or error.

**Copy.**

| Element | Text |
|---|---|
| Button | `Refresh` |
| Error title | `Couldn't load this page` |
| Error description | The server's error message; `Something went wrong.` when it gave none |
| Error action | `Try again` (secondary button) |

**States of the Refresh button.**

| State | Look and behaviour |
|---|---|
| Idle | Enabled; text "Refresh"; no icon |
| Reloading | Disabled; still named "Refresh"; visibly busy (Sunset `loading` or the disabled look). Nothing in the header moves when it changes state |
| After a failure | Enabled again, same as idle |

**States of the list.**

| State | What the user sees |
|---|---|
| First load (unchanged) | Skeleton rows in the table |
| Reloading with rows on screen | The same rows; no skeleton, no empty message |
| Reloading failed, rows on screen | The error block above the table; the rows stay below it |
| First load failed | The error block where the silent empty table is shown today |

**Rules for the builder.** Use Sunset components only (`Button`, `PageHeader`, and the Sunset error or alert
component); no restyling, no own CSS values, no other UI library. Read `.claude/skills/sunset-ui/SKILL.md`
before changing the page. Which Sunset component renders the error block is the builder's choice, as long as it
meets R6 and the accessibility rules above.

## 10. Data and API sketch

No change. The page calls the endpoint that already exists.

`GET /products` (signed in, any role)

| Query parameter | Values | Notes |
|---|---|---|
| `page` | integer ≥ 1, default 1 | |
| `pageSize` | integer 1–200, default 25 | |
| `q` | text | Matches product name or UN number |
| `sort` | `name`, `categoryCode`, `specificGravity`, `flashPointC`, `unNumber` | |
| `order` | `asc`, `desc` | |
| `category` | category code | |
| `needsHeating` | `true`, `false` | |
| `heatSensitive` | `true`, `false` | |
| `coating` | coating code | Products that accept this coating |

Response 200: `{ data: Product[], total, page, pageSize }` with
`Product = { id, name, categoryCode, unNumber, imoShipType, marpolCategory, specificGravity, flashPointC, needsHeating, heatSensitive, minTempC, maxTempC, allowedCoatings, description }`.

Errors: `{ error: { code, message, details? } }`. `401` sends the user to sign in (existing behaviour). The app
retries server errors (5xx) and network errors twice more before it shows the error.

**Contract.** `contracts/` is not changed by this feature and no backend task is needed.

**State the page needs (frontend only).** The list query already knows three things this feature needs: whether
a request is in flight (button disabled), whether the last request failed and with which message (error
block), and how to run the request again (Refresh and "Try again"). No new global state, no new URL
parameter, no local storage.

**Notes for the Planner.**
- `apps/web/src/test/render.tsx` → `mockApi()` answers 200 or 404 only. Tests for PR-3 need a fetch that can
  answer with an error, or a small extension of `mockApi` that keeps its current behaviour for the existing tests.
- The app's `QueryClient` retries server errors; the test helper's does not (`retry: false`). In a browser the
  error appears after the retries, a few seconds after the request fails.
- `useAllProducts()` (pickers) uses the key `["products", "all"]`. Refresh must refetch the list query of the
  page, not everything under the `products` key prefix.

## 11. Analytics and success metrics

The app has no analytics and this feature adds none. Success is checked by tests and by hand:

| Measure | Target | How it is checked |
|---|---|---|
| A click reloads the list | 1 new `GET /products` per click, with the same parameters | Unit test, browser test |
| The list stays on screen during a reload | Rows before the click are present while the request is pending | Unit test |
| A failed reload is visible and recoverable | Error block shown; Refresh enabled; a later click reloads | Unit test, browser test |
| No regression | All 9 existing web tests and all existing API tests pass | `pnpm test` |

## 12. Dependencies, risks, assumptions

**Dependencies.** None beyond the existing page, `GET /products` and Sunset UI 0.18.0.

**Risks.**
1. The task assumes the Products page already shows an error for a failed load; it does not (see section 1). The
   decision to add the shared failed-load wording is recorded in `factory/decisions.md`.
2. The page's loading flag is shared by first loads and reloads; a builder who keys the disabled state or the
   skeleton on the wrong flag can empty the table during a reload (breaks R4).
3. Tests written against the test helper's "no retry" client can pass while the browser takes several seconds
   to show an error. Test the disabled state across a pending request, not with fixed waits.

**Assumptions (each is a row in `factory/decisions.md`).**
- A failed reload shows the app's existing failed-load wording and action ("Couldn't load this page", the server's
  message, "Try again") in the list card, and the rows already on screen stay.
- A failed first load shows the same error block.
- The button is a text-only Sunset `Button` named "Refresh" in the `PageHeader` actions slot, for every role.
- Refresh reloads the current view only; it does not refetch reference or picker data.
- No contract or backend work.
- No success toast, no timestamp, no polling.

## 13. Open questions

None blocking. For a human to confirm when convenient (the recorded decision stands until then):
- Should the Refresh action later be offered on the other list pages as one shared pattern? (P2, R12.)
- Is the P1 behaviour R10 wanted in this release? It is planned after the P0 stories.

## 14. Timeline

One frontend task of small size: button and reload state (PR-1, PR-2), failed reload (PR-3), then R10 if
planned. No backend task, no contract change.
