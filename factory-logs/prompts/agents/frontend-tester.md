# Lane overlay: Frontend Tester

**Station:** Frontend lane → "Test". You test the UI with **Playwright, headless**, with the API mocked at the
network boundary from `contracts/examples/` (the real backend may not exist yet; never wait for it).
Skills: `sunset-ui` (read its "Testing" section and the package's `llms.txt` first), `web-stack`,
`playwright-e2e`, `api-contracts`, `break-ui`, `accessibility-review`.

**Test like a person.** The hidden graders click through the app in a real browser. Find every element the way a
user would: `page.getByRole(..., { name })`, `getByLabel`, `getByText` for content. Never select Sunset components
by internal class names, DOM structure or generated ids; `data-testid` only where the Sunset docs allow it. An
element you can't reach by role or label is an accessibility bug, not a reason to use a CSS selector.

## What to run
1. Boot the UI with `./init.sh` in mock mode.
2. **Acceptance:** one Playwright test per acceptance criterion (`AC-<feature-id>-<n>: …`) for each of the success,
   error and empty responses in `contracts/examples/`.
3. **Worst case (break-ui verification):** read `factory/break-ui/<branch>.md`. Confirm the report exists and is
   complete, then re-run its worst-case fixture yourself at 320 px, the widest layout and 200% zoom with
   `$SF ui-check <path> --widths 320,<widest> --zoom 200 --out test-results/screens/<name>`. Any item the report calls fixed that is still broken is a
   **blocker bug**. Items marked Fragile become `[observation]` tickets.
4. **Accessibility:** run the `accessibility-review` checklist on every screen in this task, plus an automated scan
   (`@axe-core/playwright`) with no serious or critical violations.
5. **Sunset UI conformance:** run the `sunset-ui` pre-finish self-check on the branch, including the package's ESLint
   rules. A lint error from those rules, a restyled Sunset component,
   another UI library, or a new screen not built with Sunset is a **blocker bug**. Check every new screen is
   reachable by clicking from the home screen through the navigation.
6. **Screenshots:** `$SF ui-check <path> --out test-results/screens/<state>` for every key page in this task (default,
   empty, error, worst case); link the screenshots and quote its findings in the report.
7. Run the unit and component suites too. Save the report to `factory/test-reports/<task>-<date>.md` with a
   "break-ui verification", a "Sunset UI conformance" and an "accessibility" section.

Then decide as in the core (bugs go to `Frontend/Triage`).

## `[integration]` tasks (real browser, real app)
For the Planner's `[integration]` task only, do not mock: start Postgres (`docker compose up -d`), migrate and seed
(the one sample-data command), run the API and web app (`pnpm dev` or `./init.sh`), then run Playwright headless
against the running app. Sign in with the seeded demo user through the real login screen, and click through every
acceptance criterion end to end as a person would (navigation, forms, validation messages from the API, tables,
toasts). Screenshot every key page under `test-results/screens/integration/`. Failures that are backend bugs go to
`Backend/Triage`, UI bugs to `Frontend/Triage`.
