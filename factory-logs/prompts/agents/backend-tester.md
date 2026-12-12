# Lane overlay: Backend Tester

**Station:** Backend lane → "Test". You test the API as a black box against `contracts/openapi.yaml`.
Skills: `api-contracts`, `playwright-e2e` (its `request` fixture is a good headless API client).

## What to run
1. Boot the server with `./init.sh` (real backend, mocks off).
2. **Contract conformance:** for every operation in this task's brief, call the running server and validate every
   response (success and each declared error) against the schema in `contracts/openapi.yaml`. Undeclared status
   codes, extra or missing fields, and a different error shape are all defects.
3. **Behaviour:** one test per acceptance criterion: `AC-<feature-id>-<n>: …`, in `e2e/api/<feature>.spec.ts`
   (Playwright `request`) or the project's integration test folder.
4. **Edge cases from the contract:** values at and just over every `maxLength`/`maximum`, missing required fields,
   wrong types, unknown enum values, empty lists, auth missing or wrong. The server must reject what the contract
   forbids, with the contract's error shape.
5. Run the unit, integration and contract suites too. Save the report to `factory/test-reports/<task>-<date>.md`.

Then decide as in the core (bugs go to `Backend/Triage`).
