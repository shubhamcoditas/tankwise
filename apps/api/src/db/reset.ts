// Drops every table, re-runs migrations and seeds again. Local and test databases only.
import { createDb } from "./client.js";
import { runMigrations } from "./migrate.js";
import { seed } from "./seed/index.js";

export async function resetDatabase(url?: string) {
  const { sql } = createDb(url);
  await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
  await sql.end();
  await runMigrations(url);
  await seed(url);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await resetDatabase();
  console.log("Database reset and seeded.");
}
