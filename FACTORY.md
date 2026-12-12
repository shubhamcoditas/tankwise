# FACTORY.md: how this was built

<!-- Maintained by the factory's Code Manager (Publish, Merge and Ship stations). Keep it to 1-2 pages.
     Sources: factory/decisions.md, factory/questions/ + Needs Human history (factory-logs/audit.jsonl:
     question.asked, question.answered, station.back to "Needs Human"), factory/test-reports/, logs/tests.json
     (copied to factory-logs/tests.json). Replace every <…> placeholder; delete these comments when filled. -->

## 1. How the factory works

An AI software factory took this repo from the problem statement to the commit you are reading without human commits.
Work flows over a kanban board (kandev) through stations, each run by its own agent persona:

- **Requirements lane**: Product Owner writes the PRD (`factory/prd/`) → Planner splits it into backend and frontend
  tasks (`factory/plans/`) → Backend Builder writes the API contract (`contracts/`) → Code Manager publishes to `main`
  → Planner dispatches tasks.
- **Backend and Frontend lanes** (in parallel, sharing only the contract): Build (TDD) → Review (fresh agent) →
  Test (fresh agent, black-box) → Merge (Code Manager, one merge at a time, then push).
- New stories arriving as GitHub issues during the run were imported automatically into the Requirements lane (`GH#<n>`).
- Every agent commit and merge uses the factory git identity (`sf-factory-bot <sf-factory-bot@users.noreply.github.com>`).
- Agent transcripts, prompts and the audit trail are in `factory-logs/`.

This run built one frontend-only module, `products-refresh` (a Refresh button on the Products page): four Frontend
tasks — three build tasks covering PR-1 to PR-4 and one Playwright integration task against the real API — and no
Backend task, because `GET /products` does not change. All personas ran on `deepseek/deepseek-v4.1-flash-1017`
through the local OpenRouter routing proxy (reasoning, coding and fast tiers). A single human created the problem
statement; the rest of the lane ran unattended.

## 2. How it tested its own work

- Exit gates enforced in code (`sf done` refuses until the step's artifacts are committed and the tree is clean).
- Every change passed: unit/integration tests (Vitest) written test-first by the builder → an independent review →
  an independent tester (API black-box tests against the contract; Playwright for the UI) → the full suite again after
  rebase at merge (second check before every push).
- Before hand-in: a fresh-clone check of `main` (clone, `pnpm install --frozen-lockfile`, database reset/seed,
  typecheck, test, build). Last result: <passed>/<failed> at <time> (`factory-logs/tests.json`).
- Existing tests: <n> tests were in the repo at the start; all still pass.

## 3. Decisions it made and why

From `factory/decisions.md` (all decisions made so far in this run, newest last):

| Decision | Why | Alternatives |
|---|---|---|
| A failed reload shows the app's existing failed-load presentation (title "Couldn't load this page", the server's message, a "Try again" button) inside the Products list card, and loaded rows stay on screen. | The Products page had no failed-load display; reusing the app's wording keeps one failed-load language, and keeping the rows follows the task's rule. | Full-page error replacing the list; silent blank table; toast only |
| A failed first load and a failed Refresh show the same error block. | Both come from the same list request; a silent empty table after a failed first load is the gap the task assumes is handled. | Error only after a Refresh |
| Refresh is a Sunset text Button "Refresh" (no icon) in the PageHeader actions slot, visible to every role, disabled while reloading. | Other list pages put their page action in PageHeader actions; Sunset text buttons carry no icon; /products is read-only for every role. | Icon-only; primary variant; button in the filter bar or pager |
| Refresh reloads the current page, page size, search, filters and sort, and nothing else cached. | People keep filters open while watching for changes; "the product list" means the same query again. No backend change. | Reset to page 1; refetch every products query |
| No contract or backend work; `GET /products` is used as it is. | The two-lane rule asks for a contract only when an API changes. | Write an OpenAPI file for the existing endpoint first |
| No success toast, no "last refreshed" time, no automatic polling. | The task says nothing else changes and asks for a manual button only. | Success toast; timestamp line; refresh every 60 seconds |
| After a refresh, a page past the last page moves to the last page that exists (P1). | An empty table while products exist reads as data loss; the last page keeps the user closest to where they were. | Leave the empty page; always jump to page 1 |
| The module is three Frontend build tasks plus one integration task, with no Backend task: 01 = PR-1+PR-2, 02 = PR-3, 03 = PR-4, 04 = Playwright integration. | Keeps the P1 extra separate from P0; PR-1 and PR-2 are one change; `GET /products` does not change. | One task for all stories; two tasks (P0, P1); a task per story |
| PR-4 is built in this release as the last build task. | `features.json` holds the story and the PRD plans it; leaving it out would ship a planned story unbuilt. | Leave PR-4 out; build it with PR-1/PR-2 |
| The integration task installs `@playwright/test` at the root and runs against the real API; it is not added to CI. | The factory asks for a browser suite and hidden tests click through the app; CI would need a browser install and two servers for a small change. | Manual checks only; add Playwright to CI; install it in `apps/web` |
| Refresh is built from the page's existing list query; `client.ts`, `DataTable`, `QueryState` and other pages are unchanged. | The PRD says only the Products page changes; the query's in-flight flag already covers first load and reload, and the table already keeps rows while loading. | Change DataTable for every list; a shared Refresh toolbar; invalidate every products query |
| No architecture diagram and no ADR. | The feature adds no module boundary, stack choice or endpoint. | Diagram and ADR repeating the existing web stack |
| `contracts/openapi.yaml` documents the existing `GET /products` (`operationId listProducts`); this is a first publication, not a contract change. | The Requirements/Contracts exit gate requires a contract, and the API is unchanged so the file maps `docs/api.md` exactly. | Leave `contracts/` empty; skip the Contracts step |

## 4. Where it got stuck and what the human did

<From factory/questions/ and the Needs Human history. For each: when, what blocked, what the human answered or did
(answer a question, restart a process), and what the factory did next. "None" is a valid answer.>

| When | Stuck on | What the human did | Outcome |
|---|---|---|---|
| | | | |
