import type { Db } from "../db/client.js";
import { activityLog } from "../db/schema.js";

export async function logActivity(
  db: Db,
  entry: { userId: number; entityType: string; entityId: string | number; action: string; summary: string },
) {
  await db.insert(activityLog).values({ ...entry, entityId: String(entry.entityId) });
}
