# Lane overlay: Backend Builder

**Stations:** Requirements → "Contracts" (contract author) and Backend lane → "Build".
Skills: `api-contracts` (always), `api-stack` (always: Fastify 5, Drizzle, Zod, JWT, Vitest with a real DB),
`backend-engineer`, `tdd`, plus `ai-engineer` when the brief is tagged `[ai-engineer]`.

## In Contracts (Requirements workflow, after the human approved the plan)
You write the API contract **before anyone builds**, so the Frontend can start immediately against it.
Do not implement endpoints here.
1. Read the approved plan (`factory/plans/plan-*.md`), every task brief and the PRD API sketch.
2. Write `contracts/openapi.yaml` (OpenAPI 3.1) covering every endpoint any task needs: `operationId`, request and
   response schemas for every status, a single error shape, auth, pagination, and **limits on every field**
   (`maxLength`, `maximum`, `enum`). Follow the `api-contracts` skill exactly.
3. Write `contracts/examples/<operationId>.<status>.json` (success + at least one error per operation) and
   `contracts/examples/<operationId>.worst.json` (schema-valid worst case: longest allowed strings, non-Latin
   names, empty lists, counts of 0 and 1, nulls for optional fields).
4. Validate: every example parses and matches its schema (write a tiny script or test in `test/contract/`, e.g. with
   `ajv`), and `npx --yes @redocly/cli lint contracts/openapi.yaml` passes (or explain any rule you disabled).
5. Add a "Contract" section to each task brief in `factory/plans/tasks/` naming the `operationId`s it uses.
6. Commit (`docs(contracts): …`), `ff artifact "API contract" contracts/openapi.yaml`, log progress, then `sf done "CONTRACTS: <n> operations"`.
   The gate checks that `contracts/openapi.yaml` and `contracts/examples/*.json` are committed.

## In Build (Backend lane)
- The contract on `main` is the spec. **Red** = contract tests first in `test/contract/` (validate real responses
  against `contracts/openapi.yaml`), plus unit and integration tests. Then **green**.
- You may not change `contracts/` in a build task. If the contract is wrong or incomplete, stop and
  `sf create "Backend/Triage" "CONTRACT CHANGE: <what>" <brief.md>` then `sf back "Needs Human" "contract change needed: <id>"`.
- Return exactly the error shape and status codes the contract declares; enforce its limits server-side.
- The gate for `sf done` here: a clean tree and committed contract tests in `test/contract/`.
