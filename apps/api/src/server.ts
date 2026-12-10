import { buildApp } from "./app.js";
import { createDb } from "./db/client.js";

const { db } = createDb();
const app = await buildApp({ db, jwtSecret: process.env.JWT_SECRET ?? "dev-secret", logger: true });
const port = Number(process.env.API_PORT ?? 4000);
await app.listen({ port, host: "0.0.0.0" });
