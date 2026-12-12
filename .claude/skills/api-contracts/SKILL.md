---
name: api-contracts
description: Contract-first API design for the Software Factory. Use in the Contracts step (writing the contract), in Backend Build (implementing and contract-testing it) and in Frontend Build (building against it without a running backend).
---

# API contracts (contract-first)

The contract is written **before** any Backend or Frontend build starts, merged to `main` in the Publish step,
and then both lanes build against it in parallel. The Frontend never waits for a real endpoint.

## Files (all under `contracts/`, committed to `main` before Dispatch)

| File | What |
|---|---|
| `contracts/openapi.yaml` | OpenAPI 3.1. Every endpoint the module needs: path, method, `operationId`, request schema, every response status with its schema, error shape. `maxLength`/`maximum`/`enum` limits on every field (break-ui reads them). |
| `contracts/examples/<operationId>.<status>.json` | One realistic example response per operation and status (at least the success one and one error). These are the Frontend's fixtures. |
| `contracts/examples/<operationId>.worst.json` | A schema-valid worst-case response: longest allowed strings, plausible non-Latin names, empty lists, counts of 0 and 1, null optional fields. |
| `contracts/CHANGELOG.md` | Every change after Publish, with the reason. |

## Rules

1. **Errors are part of the contract.** One error shape for the whole API, e.g. `{ "error": { "code": "string", "message": "string" } }`.
2. **Limits are part of the contract.** A string without `maxLength` is a finding.
3. **Contract changes after Publish** are a new task: `sf create "<Backend|Frontend>/Triage" "CONTRACT CHANGE: …" <brief>`.
   Never change `contracts/` silently inside a build task.

## Backend: implement against the contract

- Write a **contract test first** (red): for each operation, call the real handler and validate the response against
  the schema in `contracts/openapi.yaml` (for example with `ajv` + the schema, or `openapi-response-validator`).
  Also assert that the success example in `contracts/examples/` is itself valid against the schema.
- Then implement until the contract tests pass (green). Keep them in `test/contract/`.

## Frontend: build without the backend

- All API calls go through one client module (for example `src/api/client.*`) that takes its base URL from config.
- In unit tests and Playwright, **mock at the network boundary** using the example files:
  ```ts
  await page.route('**/api/members', (r) => r.fulfill({ json: require('../contracts/examples/listMembers.200.json') }));
  ```
- Cover the success, error and worst-case examples for every screen. The break-ui fixture is built from
  `<operationId>.worst.json` (same shape, so it enters through the same boundary).
- In dev, a `?mock=1` (or `VITE_API_MOCK=1`) switch serves responses from `contracts/examples/` so the UI runs with no backend.

## Integration (after both lanes merged)

The Planner's integration task runs the Playwright suite against the **real** server with mocks off.
Any mismatch is a bug against whichever side broke the contract.
