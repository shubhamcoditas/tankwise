# CR: Decide whether the app must meet WCAG 2.1 AA contrast: d

- kandev task: `ba5e9e47-ffe8-4d12-a813-319df873a609`
- now at: Requirements / Inbox (SCHEDULING)
- created: 2026-12-12T11:26:30.054723Z · updated: 2026-12-12T11:26:30.328235Z
- sessions (one per station visit): 1

## Task description

# CR: Decide whether the app must meet WCAG 2.1 AA contrast; its filled (default) buttons are at 3.03:1 on every screen

Severity: major (if WCAG 2.1 AA is required) · Feature: none (pre-existing, app-wide) · Found by: Tester, in the
QA run of `[frontend-builder] Refresh button and reload of the current list` (task `72c6ca43-684d-41af-9265-33369c2f4753`)
· Build: fc96121 · Filed by: Planner (Triage), task `97040420-f992-4b20-aff8-1041b109956f`

This is a **change request for the Product Owner**, not a build task. It needs a decision on scope.

## Steps to reproduce
1. Start the web app (`./init.sh`, then `pnpm --filter @tankwise/web dev`) in mock mode and open `/customers`
   signed in as `commercial` (the page then shows the `New customer` button).
2. Run an axe-core 4.14.1 WCAG 2.1 A/AA scan on the page.
3. Read the `color-contrast` node: `button[data-slot="button"][data-variant="default"]`.

## Expected
If the product must meet WCAG 2.1 AA 1.4.3, the label of every default button is at least 4.5:1.

## Actual
axe reports `color-contrast` (serious) on `New customer`: white on `#4a93ff` = 3.03:1, 14 px normal text, expected
4.5:1. The same measurement was made on the Products Refresh button, which uses the same Sunset `default` variant.

`default` is Sunset's filled primary style: white text on `--sunset-primary`, which is `blue-500` (`#4A93FF`) in the
light theme. By the palette values, white on `#4A93FF` is 3.04:1.

The style is the same for every default button. `apps/web/src` has 15 `<Button>` usages without a `variant`, among them:

- page header actions: `New customer` (`CustomersPage`), `New order` (`OrdersPage`), `VoyagesPage`, `UsersPage`;
- form submits: `CustomerFormDialog`, `OrderFormDialog`, `VoyageFormDialog`, `UsersPage`, `RulesPage`, `PortDetailPage`,
  `TankSheet`, `ManifestDetailPage`;
- `LoginPage` (Sign in) and `NotFoundPage`.

Only `New customer` and the Products Refresh button were measured with axe. The other buttons share the same style, so
they should give the same result; they were not scanned.

## Evidence
- `factory/test-reports/01-refresh-button-and-reload.md` §6 and §7 (on branch `feature/frontend-builder-ref-53x`):
  `/customers` as `commercial` shows shared shell + `New customer` at 3.03:1.
- `factory/bugs/BUG-frontend-builder-ref-1.md` (same branch).
- Sunset UI 0.18.0: `agents/components/button.md` (variant table), `tokens.css` (`--sunset-palette-blue-500: #4A93FF`).

## Suspected area
Not app code: the Sunset UI light theme's primary colour. The app may not change it
(`.claude/skills/sunset-ui/SKILL.md`: never set any `--sunset-*` variable, no raw colours, no restyling).

## What the Product Owner decides
1. **Does the PRD require WCAG 2.1 AA?** No PRD text says so today. The accessibility row of
   `factory/prd/01-products-refresh.md` §8 asks for a real button with a stable accessible name and no status by
   colour alone; it sets no contrast minimum. The 4.5:1 bar comes from the Tester's axe scan and from the repo skills
   (`ui-designer`, `accessibility-review`).
2. **If yes, how is it met?** Options:
   - Use Sunset's `secondary` variant (white, `neutral-900` text, 17.9:1; 16.2:1 on hover) or another passing
     variant for buttons whose label is white on primary today. This changes the look of the main action on every
     screen and needs its own plan, a design pass and a PRD update. The Products Refresh button already takes this
     route (`factory/decisions.md`).
   - Ask the Sunset UI team for a primary colour that passes 4.5:1 with white text in the light theme
     (`blue-600` `#3467B2` would be 5.63:1 with white, by the palette values). This keeps the look but depends on a
     package release.
3. **If no**, record it as an accepted exception so the Tester stops blocking releases on it.

Text in other primary colours (for example the `link` variant, which uses the separate `--sunset-primary-text` token) was not scanned.

## Skill tag
None until the Product Owner sets the scope. Then `ui-designer` (variant choice across screens) and
`frontend-builder` (one task per group of screens).


---

## Session c108108c: SF · Product Owner (started 2026-12-12T11:26:30.171003Z, CREATED)

