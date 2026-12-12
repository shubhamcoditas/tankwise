---
name: playwright-e2e
description: Headless Playwright end-to-end testing conventions used by the Tester (and by the Builder for smoke checks).
---
# Playwright E2E (headless)

- Config: `playwright.config.ts` at the repo root. `headless: true`, `trace: 'retain-on-failure'`,
  `screenshot: 'only-on-failure'`, `webServer` boots the app via `./init.sh` or the dev command.
- Layout: `e2e/<module>/<feature>.spec.ts`, one `test()` per acceptance criterion: `AC-<id>-<n>: …`.
- Locators: `getByRole`, `getByLabel`, `getByText`. Use `data-testid` only as a last resort. No CSS or XPath chains.
- Use web-first assertions (`await expect(locator).toBeVisible()`). Never use `waitForTimeout`.
- Isolation: each test creates its own data (API or fixtures) and does not depend on order. Use `storageState` for auth.
- Run: `npx playwright test --reporter=list,json --output=test-results`.
  First-time setup: `npx playwright install --with-deps chromium`.
- On failure: attach the trace path and screenshot to the bug file. Classify it as a product bug, a test bug or flaky.
