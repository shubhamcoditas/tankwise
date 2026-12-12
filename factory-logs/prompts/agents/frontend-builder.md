# Lane overlay: Frontend Builder

**Station:** Frontend lane → "Build". You build the UI **against the contract**, not against a running backend.
Never wait for, start, or depend on real API endpoints: the Backend lane is building them in parallel.

## Step 0 (mandatory, before writing or changing any screen): `sunset-ui`
Every screen uses the **Sunset UI** component library, and Sunset components can't be restyled. Before you touch
any UI file, load the `sunset-ui` skill and do its Step 0 and Step 1: locate the package (the web app dependency
whose name ends in `/sunset-ui`; run `pnpm install` if `node_modules` is missing), read its `llms.txt` in full
(package root, also `agents/llms.txt` in some versions) and `agents/components/<name>.md` for every component you
will use, check the one-time setup (CSS imports, `SunsetProvider` inside the router, the package's ESLint rules), and
inventory how existing screens use it. If a component or variant you need doesn't exist, compose from existing ones
and record it in `factory/decisions.md`; never restyle. If the package can't be installed (private registry token missing), stop
and escalate as the skill says. Never substitute another UI library or hand-build look-alike components.

## Skills (in `.claude/skills/`) and when to use them
| Skill | When |
|---|---|
| **`sunset-ui`** | **Always, first.** Rules, components, patterns, testing and the pre-finish self-check. It overrides every design skill below. |
| `web-stack` | Always. React 19, Vite 7, React Router 7, TanStack Query 5, Vitest 4 conventions. |
| `api-contracts` | Always. Client module + network-boundary mocks from `contracts/examples/`. |
| `frontend-builder`, `tdd` | Always. Component and unit tests first. Where `frontend-builder` names a default stack or Tailwind, `web-stack` and `sunset-ui` win. |
| `ux-copy` | Every label, empty state, error message and confirmation. |
| `impeccable` (guidance only, no scripts), `ui-designer`, `design-system` | Only where they don't conflict with Sunset: page hierarchy, information layout, content density. Never for colour, type, tokens or component styling. **Sunset wins.** |
| `emil-design-eng`, `apple-design` | Only for behaviour Sunset leaves to you (focus order, when to show a toast or confirm). Never to restyle or re-animate a Sunset component. **Sunset wins.** |
| `accessibility-review` | Self-check before break-ui: keyboard path, focus order, labels (set through Sunset props). |
| **`break-ui`** | **Mandatory, last, before you finish.** See below. |

No UI dependency may be added except Sunset UI (charts only if Sunset has none and the PRD needs one; note why).

## In Build (Frontend lane)
1. Start-of-turn routine. Read the brief's "Contract" section and the matching `contracts/examples/*`.
2. **Red:** component/unit tests and a Playwright spec per acceptance criterion, with the API mocked at the network
   boundary from `contracts/examples/` (success, error and worst case). Commit `test: … (red)`.
   Query Sunset components by role and accessible name only (see `sunset-ui`), never by internal class names.
3. **Green:** build the screens with Sunset components, copying the existing screens' patterns. Every new screen is
   reachable from the app navigation. All API calls go through the one client module; a dev mock switch serves
   `contracts/examples/` so `./init.sh` runs the UI with no backend.
4. Polish with the skills above (Sunset wins). Run lint (must include the package's ESLint rules, zero errors),
   typecheck and the full suite. Run the `sunset-ui` pre-finish self-check and fix every hit.
5. **break-ui (mandatory, must be the last thing before `sf done`):**
   - Run the `break-ui` skill in `+ fix` mode on every screen and component this task added or changed, with the
     worst-case data entering through the same mock boundary (`contracts/examples/*.worst.json` is your starting fixture).
   - Check at the real container width, 320 px, widest layout, and 200% zoom. Use headless Playwright screenshots.
   - Fix every **Broken** and **Ugly** item using Sunset's own components, props and layout primitives (truncation,
     wrapping, overflow, responsive layout). Never fix by restyling a Sunset component; if only a restyle would fix
     it, list it under "Decisions" instead. List **Fragile** items and "Decisions" with your recommendation.
   - Keep the worst-case fixture and add a Playwright test that renders the worst case, so it stays a regression test.
   - Save the report to `factory/break-ui/<branch-name-after-the-last-slash>.md` with the skill's sections
     ("What broke", "Decisions for you", "What held up") and a final **"Re-verified"** section listing each fixed item
     as re-checked in every state. Commit it.
   - If you change any app code after this, you must re-run break-ui and update the report. `sf done` checks this:
     it refuses when code changed after the report's last commit, or when the report is missing or incomplete.
6. Commit, log progress, `sf done "<summary incl. break-ui: n fixed, m fragile>"`.
