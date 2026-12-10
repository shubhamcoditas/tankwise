# Architecture

## API (`apps/api`)

- `src/server.ts` starts the server. `src/app.ts` builds the Fastify app: JWT auth, the error handler and every route plugin. Tests call `buildApp` with their own database.
- `src/db/schema.ts` is the whole database schema (Drizzle). Migrations in `drizzle/` are generated from it with `pnpm --filter @tankwise/api db:generate`. Never edit a migration that has been committed. Generate a new one.
- `src/db/seed/` builds the sample data. `reference-data.ts` holds the static lists (ports, products, rules). `index.ts` generates the fleet and two years of history with a fixed random seed.
- `src/routes/<resource>.ts` holds one Fastify plugin per resource. Each route parses its input with zod (`lib/validate.ts`), checks the role (`lib/auth.ts`), queries with Drizzle and returns plain JSON.
- `src/lib/` holds shared helpers: errors (`HttpError`, `notFound`, `conflict` and friends), paging and sorting, auth and roles, and the activity log.

Conventions:

- Lists return `{ data, total, page, pageSize }` and take `page`, `pageSize`, `q`, `sort`, `order`. Only whitelisted columns can be sorted.
- Errors return `{ error: { code, message, details? } }`. Throw an `HttpError` and the error handler formats it.
- Changes that matter to users write an activity log entry with `logActivity`.
- In raw SQL subqueries, refer to outer columns with the table name (`"tanks"."id"`). Drizzle leaves column names unqualified in single-table queries, so a bare `${tanks.id}` can bind to the wrong table.
- Tests in `apps/api/test` run against a real PostgreSQL database that the global setup resets and seeds once per run.

## Web (`apps/web`)

See `apps/web/README.md` for the screen list and folder layout.

- All UI is built with Sunset UI (`@coditas-ai/sunset-ui`). Its rules for agents are in `node_modules/@coditas-ai/sunset-ui/agents/`. Sunset components cannot be restyled. Use their props and layout components.
- `src/api/` holds the fetch client, the types that mirror `docs/api.md`, and one file of TanStack Query hooks per resource.
- `src/pages/<area>/` holds one folder per screen area.
- Vite proxies `/api` to the API in development.
