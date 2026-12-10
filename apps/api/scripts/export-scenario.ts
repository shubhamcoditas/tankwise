// Exports a planning scenario as the CSV files described in the cargo allocation brief.
//
//   pnpm --filter @tankwise/api export:scenario -- --out ../../scenario-out --vessels V1,V2,V3,V4,V5 --limit 60
//
// Files: vessels.csv, cargo_orders.csv, compatibility.csv, adjacency_rules.csv, initial_state.csv, out_of_service.csv
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { sql } from "drizzle-orm";
import { createDb } from "../src/db/client.js";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "scenario-out" },
    vessels: { type: "string", default: "V1,V2,V3,V4,V5" },
    status: { type: "string", default: "open" },
    limit: { type: "string", default: "80" },
  },
});

const vesselIds = values.vessels!.split(",").map((v) => v.trim());
const outDir = path.resolve(values.out!);
mkdirSync(outDir, { recursive: true });
const { db, sql: conn } = createDb();

const csv = (rows: Record<string, unknown>[], columns: string[]) =>
  [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
const cell = (v: unknown) => {
  const s = Array.isArray(v) ? v.join("|") : v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const write = (name: string, body: string) => {
  writeFileSync(path.join(outDir, name), body);
  console.log(`wrote ${name}`);
};

const ids = sql.join(vesselIds.map((v) => sql`${v}`), sql`, `);

const tanks = await db.execute<Record<string, unknown>>(sql`
  SELECT t.vessel_id, v.name AS vessel_name, t.code AS tank_id, t.capacity_m3, t.coating_code AS coating,
         t.heating_available, t.side AS position, t.row,
         COALESCE((SELECT array_agg(a2.code ORDER BY a2.row, a2.side) FROM tank_adjacency a JOIN tanks a2 ON a2.id = a.adjacent_tank_id WHERE a.tank_id = t.id), '{}') AS adjacent_tanks,
         t.in_service
  FROM tanks t JOIN vessels v ON v.id = t.vessel_id
  WHERE t.vessel_id IN (${ids})
  ORDER BY length(t.vessel_id), t.vessel_id, t.row, t.side`);
write("vessels.csv", csv(tanks, ["vessel_id", "vessel_name", "tank_id", "capacity_m3", "coating", "heating_available", "adjacent_tanks", "position", "row"]));
write("out_of_service.csv", csv(tanks.filter((t) => !t.in_service), ["vessel_id", "tank_id"]));

const orders = await db.execute<Record<string, unknown>>(sql`
  SELECT o.reference AS order_id, p.name AS cargo_name, p.category_code AS category, o.volume_m3,
         o.freight_rate_usd_per_m3, p.needs_heating, p.heat_sensitive, p.allowed_coatings,
         lp.unlocode AS load_port, dp.unlocode AS discharge_port
  FROM cargo_orders o
  JOIN products p ON p.id = o.product_id
  JOIN ports lp ON lp.id = o.load_port_id
  JOIN ports dp ON dp.id = o.discharge_port_id
  WHERE o.status = ${values.status}
  ORDER BY o.laycan_start, o.reference
  LIMIT ${Number(values.limit)}`);
write(
  "cargo_orders.csv",
  csv(orders, ["order_id", "cargo_name", "category", "volume_m3", "freight_rate_usd_per_m3", "needs_heating", "heat_sensitive", "allowed_coatings", "load_port", "discharge_port"]),
);

const compat = await db.execute<Record<string, unknown>>(sql`
  SELECT previous_category, next_category, allowed, cleaning_level, cleaning_cost_usd, cleaning_hours
  FROM compatibility_rules ORDER BY previous_category, next_category`);
write("compatibility.csv", csv(compat, ["previous_category", "next_category", "allowed", "cleaning_level", "cleaning_cost_usd", "cleaning_hours"]));

const adj = await db.execute<Record<string, unknown>>(sql`
  SELECT category_a, category_b, can_be_adjacent, reason FROM adjacency_rules ORDER BY category_a, category_b`);
write("adjacency_rules.csv", csv(adj, ["category_a", "category_b", "can_be_adjacent", "reason"]));

const initial = await db.execute<Record<string, unknown>>(sql`
  SELECT t.vessel_id, t.code AS tank_id, last.name AS previous_cargo, last.category_code AS previous_category
  FROM tanks t
  LEFT JOIN LATERAL (
    SELECT p.name, h.category_code FROM tank_cargo_history h JOIN products p ON p.id = h.product_id
    WHERE h.tank_id = t.id ORDER BY h.loaded_at DESC LIMIT 1
  ) last ON true
  WHERE t.vessel_id IN (${ids})
  ORDER BY length(t.vessel_id), t.vessel_id, t.row, t.side`);
write("initial_state.csv", csv(initial, ["vessel_id", "tank_id", "previous_cargo", "previous_category"]));

await conn.end();
console.log(`Scenario written to ${outDir}: ${tanks.length} tanks, ${orders.length} orders.`);
