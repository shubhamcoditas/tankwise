---
name: sunset-ui
description: Mandatory rules for building any web UI with the Sunset UI component library. Use BEFORE writing or changing any screen, page, route, layout, form, table, dialog, component, style or UI test in the web app, and when reviewing or testing frontend work. Every screen must use Sunset components and Sunset components must never be restyled.
---
# Sunset UI (mandatory for every screen)

The web app's UI library is **Sunset UI**, a private React component package. Every screen uses it; new screens
must too; Sunset components can't be restyled. The package ships its own rules for agents. They outrank everything
else in this repo about look and feel (impeccable, design-system, ui-designer, emil-design-eng, apple-design, your
own taste). If another skill conflicts with Sunset, **Sunset wins**.

**Naming.** The package is the web app dependency whose name ends in `/sunset-ui`. Below, `<pkg>` means that full
name (use it in imports) and `$SUNSET` its install folder. `apps/web` is the web package (use the real path if the
workspace names it differently). Component choice, pop-up and state rules: [reference/rules.md](reference/rules.md).

## Step 0: load the rules (before touching any UI file)
1. Locate it:
   ```bash
   grep -rhoE '"[^"]*/sunset-ui"' apps/*/package.json packages/*/package.json package.json 2>/dev/null | sort -u
   ls -d node_modules/*/sunset-ui apps/*/node_modules/*/sunset-ui 2>/dev/null
   ```
2. No folder? Run `pnpm install` at the repo root. If it fails on the private registry (401/403/404 for the
   `*/sunset-ui` package): **STOP UI work.** The project `.npmrc` (committed) maps the scope to the registry; the
   token belongs only in the user's `~/.npmrc`, never in the project. Write the question with the exact error and
   your recommended fix, then `$SF back "Needs Human" "Sunset UI install blocked: <error>"` and `ff human "..."`.
   Never substitute another library, stub the package, or hand-build look-alikes. Never print a token.
3. Read `llms.txt` **in full**. It sits at the package root (`$SUNSET/llms.txt`); some versions also have
   `$SUNSET/agents/llms.txt`. Glob both: `ls $SUNSET/llms.txt $SUNSET/agents/llms.txt 2>/dev/null`.
   Then read the package's own agent guides in `$SUNSET/agents/`: `rules.md` (the hard rules, current for this
   version) and `setup.md` (one-time app setup) in full; `global.md`, `icons.md` and `motion.md` when relevant.
   Where they disagree with this skill, the package wins (it is versioned with the components).
4. For **every** component you will use or change, read `$SUNSET/agents/components/<component>.md`.
   Fallback if missing: `grep -n` for the component in `$SUNSET/agents/sunset-full.md` (all guides + every component
   API) or `$SUNSET/llms-full.txt`, and read only that section. `llms-full.txt` is ~850 KB: never read it whole.
5. After a version bump, skim `$SUNSET/CHANGELOG.md`.
6. Note in your task notes: rules that apply, components chosen, anything the docs forbid. Never guess a prop.

## Step 1: setup check (once per app; check what exists before adding anything)
- Peer deps in the web package: `react`/`react-dom` ≥ 19.2 and `recharts` ≥ 3.8 (needed even without charts).
- `apps/web/src/main.tsx` imports `"<pkg>/styles.css"` and `"<pkg>/base.css"` exactly once.
- The app is wrapped once in `SunsetProvider theme="light"`. With React Router it sits **inside** the router (in the
  root layout route) so it can navigate:
  `const navigate = useNavigate(); <SunsetProvider theme="light" navigate={(href) => navigate(href)}>`.
- `eslint.config.mjs` includes the package's lint rules. If the repo lacks them, merge this in without breaking the
  existing config:
  ```js
  import sunset from "<pkg>/eslint";
  import tseslint from "typescript-eslint";
  export default [{ files: ["**/*.{jsx,tsx}"], languageOptions: { parser: tseslint.parser }, ...sunset.configs.recommended }];
  ```
  Rules: no-seal-bypass, no-raw-color, no-arbitrary-values, no-token-override, no-foreign-ui-imports,
  require-provider, controlled-pair, trigger-child, overlay-stacking, icon-weight, no-own-gap, card-size.
- Per-component entry points exist (`"<pkg>/button"`); follow whichever import style the app already uses.

## Step 2: copy the existing patterns
New screens must look and behave like existing ones. Inventory first:
```bash
PKG=$(grep -rhoE '"[^"]*/sunset-ui"' apps/web/package.json | tr -d '"' | head -1)
grep -rlE "from ['\"]$PKG" apps/web/src          # files using Sunset: read 2-3 screens fully
grep -rhoE "from ['\"]$PKG[^'\"]*['\"]" apps/web/src | sort | uniq -c | sort -rn
```
Note the file paths of: the shell (Sidebar/TopBar/Breadcrumb), Page + PageHeader usage, the form pattern
(Field + FieldError), the data table pattern, Dialog/Sheet usage, toasts (Sonner), PageState/Empty/Skeleton
states, the sign-in page (AuthSplit). Reuse them exactly; add new routes to the existing navigation the same way.

## Hard rules (from the package's llms.txt; its lint rules enforce most)
1. **Sunset for every primitive it offers.** Plain HTML only for what it genuinely lacks (check llms.txt first).
2. **Never restyle.** Never pass `className`, `style`, `asChild` or `render` to a Sunset component (dropped at
   runtime and a TS error), nor styling props under other names (`wrapperStyle`, `classNames`, `className` in toast
   options). Never target Sunset internals (classes, DOM structure). No `!important`, no CSS-in-JS, no wrappers that
   change its look. Choose looks only through documented props (`variant`, `size`, `tone`, ...).
3. **Layout only via** `Page`, `PageHeader`, `Section`, `Grid`/`GridItem` (12 columns; `span`/`spanMd`/`spanLg`),
   `Stack` (`direction`, `gap`, `align`, `justify`, `wrap`) or your own wrapper element. CSS on your own wrapper may
   read only `data-slot`/`data-variant`/`data-size`/`data-active`/`data-state` from Sunset.
4. **Spacing** only `var(--sunset-space-N)` (N = 1-8 or 12; 4 px each) or Stack/Grid `gap`. Content gaps are 12 px
   by default: never set your own gap. Never set card heights or widths.
5. **Colour**: no raw hex/rgb. Status colours via `var(--sunset-status-success|warning|info)` (plus `-foreground`,
   `-subtle`, `-subtle-foreground`) and `var(--sunset-destructive)` / `-subtle`. Never set any `--sunset-*` variable.
   No new design tokens.
6. **No other UI library** (MUI, Chakra, Ant, Mantine, Radix/shadcn kits, Headless UI, Bootstrap, react-select,
   react-toastify, ...). Never copy Sunset source or shadcn component code into the app. Non-visual helpers are fine.
7. **Icons**: Phosphor only. Picture icons `weight="duotone"`; glyphs (check, minus, plus, x, carets, arrows,
   chevrons, dots, spinner) keep the default weight. Primary/secondary text buttons carry no icon.
8. **Controlled pairs**: `value`+`onValueChange`, `checked`+`onCheckedChange`, `open`+`onOpenChange` (or the
   `default*` props). Never put your own `<button>`/`<a>`/`<input>` inside a `*Trigger`.
9. **Overlays**: Dialog for confirms and one-step create/edit; Sheet for detail/filters/settings; never stack them.
   Full rules in reference/rules.md.
10. **Accessibility through props**: Field labels, documented accessible-name props for icon-only buttons, dialog
    titles. Don't hand-roll ARIA around Sunset.
11. **Missing component or variant?** No workarounds. Compose from existing Sunset components and record a decision
    in `factory/decisions.md` (date, screen, what was needed, what you composed instead, request for the library
    team). Never restyle to fake it.

## Testing Sunset screens (hidden tests click through like a person)
- Sunset renders in jsdom with Vitest, no shims. Wrap tests in `SunsetProvider` (inside a MemoryRouter) whenever
  they open a dialog, menu, select or toast; simplest is one `renderWithProviders` helper used everywhere.
- Query by role and accessible name: `getByRole('button', { name: 'Save' })`, `getByLabelText('Email')`,
  `getByRole('dialog', { name })`, `getByRole('row', { name: /.../ })`. Same in Playwright (`page.getByRole`).
- Never select by Sunset class names, DOM structure or generated ids. `data-testid` only where the component docs
  say it is forwarded and no role/label query works. Unreachable by role = an accessibility bug to fix.
- Stable, human accessible names: the visible label; button text is the action ("Create project").
- Wait for UI, not timers: `findBy*`, `await expect(locator).toBeVisible()`.

## Pre-finish self-check (before break-ui and before `sf done`)
```bash
pnpm --filter <web-pkg> exec eslint src          # includes the package's rules: zero errors required
pnpm --filter <web-pkg> typecheck
PKG=$(grep -rhoE '"[^"]*/sunset-ui"' apps/web/package.json | tr -d '"' | head -1)
git diff main...HEAD -- 'apps/web/**' | grep -nE '^\+.*(!important|styled\(|css=\{|sx=\{|#[0-9a-fA-F]{3,8}\b|--sunset-[a-z0-9-]+\s*:)' || true
grep -nE '"(@mui|@chakra-ui|antd|@mantine|@radix-ui|@headlessui|bootstrap|react-bootstrap|react-toastify|react-select)' apps/web/package.json || true
for f in $(git diff --name-only --diff-filter=A main...HEAD -- 'apps/web/src/**/*.tsx' | grep -viE 'test|spec'); do grep -q "$PKG" "$f" || echo "NO SUNSET: $f"; done
```
Then confirm by hand (any "no" is a defect to fix now):
- [ ] Lint (package rules) and typecheck clean; no `className`/`style`/`asChild`/`render` on any Sunset component.
- [ ] Every new screen is reachable by clicking from the home screen through the navigation.
- [ ] Every data screen has loading (PageState/Skeleton), empty (Empty) and error (PageState with retry) states.
- [ ] Forms show the API's Zod validation messages per field via FieldError; submit disabled while pending.
- [ ] Every interactive element has a stable accessible name; tests use roles/labels only.
- [ ] Screens match existing ones (shell, PageHeader, table, form, toast patterns).
- [ ] break-ui fixes used Sunset props/layout primitives only; gaps are recorded in `factory/decisions.md`.

If existing app code breaks a Sunset rule, don't copy it: follow the docs and file a bug (`Frontend/Triage`).
