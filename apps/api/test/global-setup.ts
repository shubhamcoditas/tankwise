// Builds a fresh, seeded test database once per test run.
import postgres from "postgres";
import { resetDatabase } from "../src/db/reset.js";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://tankwise:tankwise@localhost:5432/tankwise_test";
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith("_test")) throw new Error(`Refusing to reset "${dbName}": the test database name must end in _test`);

  const admin = postgres(url.replace(/\/[^/]+$/, "/postgres"), { onnotice: () => {} });
  const [exists] = await admin`SELECT 1 FROM pg_database WHERE datname = ${dbName}`;
  if (!exists) await admin.unsafe(`CREATE DATABASE "${dbName}"`);
  await admin.end();

  await resetDatabase(url);
}
