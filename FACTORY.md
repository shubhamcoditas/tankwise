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
- Every agent commit and merge uses the factory git identity (`<name> <email>`).
- Agent transcripts, prompts and the audit trail are in `factory-logs/`.

<Add what was specific to this run: number of tasks, lanes, models used.>

## 2. How it tested its own work

- Exit gates enforced in code (`sf done` refuses until the step's artifacts are committed and the tree is clean).
- Every change passed: unit/integration tests (Vitest) written test-first by the builder → an independent review →
  an independent tester (API black-box tests against the contract; Playwright for the UI) → the full suite again after
  rebase at merge (second check before every push).
- Before hand-in: a fresh-clone check of `main` (clone, `pnpm install --frozen-lockfile`, database reset/seed,
  typecheck, test, build). Last result: <passed>/<failed> at <time> (`factory-logs/tests.json`).
- Existing tests: <n> tests were in the repo at the start; all still pass.

## 3. Decisions it made and why

<From factory/decisions.md: the 5-10 that matter, one line each: decision, why, alternatives.>

| Decision | Why | Alternatives |
|---|---|---|
| | | |

## 4. Where it got stuck and what the human did

<From factory/questions/ and the Needs Human history. For each: when, what blocked, what the human answered or did
(answer a question, restart a process), and what the factory did next. "None" is a valid answer.>

| When | Stuck on | What the human did | Outcome |
|---|---|---|---|
| | | | |
