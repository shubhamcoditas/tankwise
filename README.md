# Tankwise

Tankwise is the operations app of a chemical tanker company. It tracks the fleet and every tank on each ship, ports and terminals, the products the company carries, customers and their cargo orders, voyages and port calls, cargo manifests, tank cleanings and the safety rules for loading cargo.

It is a pnpm monorepo:

| Path | What |
|---|---|
| `apps/api` | REST API. Node.js, TypeScript, Fastify, Drizzle ORM, PostgreSQL |
| `apps/web` | Web app. React 19, TypeScript, Vite, React Router, TanStack Query, Sunset UI |
| `docs/` | API reference, domain guide, architecture notes |

## What this release adds

A **Refresh** button in the header of the Products page (`/products`) reloads the product list from the API without
reloading the browser. It reloads the page, page size, search text, filters and sort that the user is looking at.
While the request is in progress the button is disabled and the rows already on screen stay. If the reload (or the
first load) fails, the list area shows the app's standard failed-load error ("Couldn't load this page", the server's
message and a "Try again" button) and the loaded rows stay visible. The button and "Try again" work again afterwards.
After a refresh, a page number past the last page that exists moves back to the last page that exists. Nothing else
on any other page changes, and no API endpoint or contract changes: the page keeps using the existing `GET /products`.

## Run it

You need Node.js 22 or later, pnpm 10, Docker (for PostgreSQL) and a token for the Coditas npm registry (Sunset UI is on it).

1. **Registry token.** Sign in at https://npm.therixai.com with your Coditas account. Its setup guide shows your token. Put it in `~/.npmrc` (never commit it):
   ```ini
   //npm.therixai.com/:_authToken=<YOUR_TOKEN>
   ```
2. **Install and configure.**
   ```sh
   pnpm install
   cp .env.example .env
   ```
3. **Start the database, create the tables and load the sample data.**
   ```sh
   pnpm db:up
   pnpm db:reset      # drops everything, migrates and seeds
   ```
4. **Start the API and the web app.**
   ```sh
   pnpm dev
   ```
   The web app is at http://localhost:5173 and the API at http://localhost:4000.

Sign in as any of these. The password is `tankwise` for all of them.

| Email | Role | Can |
|---|---|---|
| `admin@tankwise.test` | admin | Everything, including users and safety rules |
| `planner@tankwise.test` | planner | Orders, voyages, tanks |
| `ops@tankwise.test` | operations | Voyages, tanks, manifests, ports |
| `commercial@tankwise.test` | commercial | Customers and orders |
| `viewer@tankwise.test` | viewer | Read only |

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | API and web app with reload |
| `pnpm test` | All tests. API tests need PostgreSQL and use the `TEST_DATABASE_URL` database, which they reset |
| `pnpm typecheck` | TypeScript checks for both apps |
| `pnpm build` | Production builds |
| `pnpm db:reset` | Fresh database with sample data |
| `pnpm --filter @tankwise/api db:generate` | New migration after you change `apps/api/src/db/schema.ts` |
| `pnpm --filter @tankwise/api export:scenario -- --out <dir>` | Writes the planning CSVs (ships, tanks, open orders, rules, previous cargo) for ships V1 to V5 |

## Sample data

The seed is deterministic: every run gives the same data. It treats 10 December 2026 as today.

- 12 ships (V1 to V12) with 216 tanks. Each tank has a capacity, a coating, maybe heating, and a list of tanks it shares a wall with.
- 63 real ports with terminals, 54 products in 10 cargo categories, 48 customers.
- About two years of history: 235 voyages, about 1,000 port calls, 1,860 cargo orders, 3,700 tank loads, 2,400 tank cleanings and 400 manifests.
- 240 open orders that no ship has taken yet, and planned voyages with orders but no tank allocation.
- Safety rules: what each category needs before it can go into a tank that held another category, and which categories must not share a wall.

All company, customer and ship names are made up.

## Docs

- `docs/domain.md`: the business, its words and its rules.
- `docs/api.md`: every endpoint.
- `docs/architecture.md`: how the code is laid out and the conventions it follows.
