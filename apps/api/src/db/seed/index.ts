// Seeds the database with a deterministic, realistic data set.
// Run with `pnpm db:seed` (expects an empty, migrated database) or `pnpm db:reset`.
import { faker } from "@faker-js/faker";
import bcrypt from "bcryptjs";
import { sql as rawSql } from "drizzle-orm";
import { createDb, type Db } from "../client.js";
import * as s from "../schema.js";
import {
  BASE_RATE,
  buildAdjacencyRules,
  buildCompatibilityRules,
  CATEGORIES,
  CERTIFICATE_TYPES,
  COATINGS,
  PORTS,
  PRODUCTS,
  SEGMENT_CATEGORIES,
  SEGMENTS,
  TERMINAL_OPERATORS,
  VESSEL_NAMES,
  type CategoryCode,
} from "./reference-data.js";

/** The seed treats this as "today", so the data looks the same whenever it is generated. */
export const SEED_TODAY = new Date("2026-12-10T06:00:00Z");
const DAY = 86_400_000;
const HOUR = 3_600_000;

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const addHours = (d: Date, n: number) => new Date(d.getTime() + n * HOUR);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const pick = <T>(arr: readonly T[]): T => arr[faker.number.int({ min: 0, max: arr.length - 1 })]!;
const int = (min: number, max: number) => faker.number.int({ min, max });
const chance = (p: number) => faker.number.float({ min: 0, max: 1 }) < p;

// Trade lanes: load region → discharge region, with the categories that typically move on them.
const LANES: [string, string][] = [
  ["Northwest Europe", "US Gulf"],
  ["US Gulf", "Northwest Europe"],
  ["US Gulf", "Latin America"],
  ["Middle East", "Far East"],
  ["Middle East", "Indian Subcontinent"],
  ["Southeast Asia", "Northwest Europe"],
  ["Southeast Asia", "Far East"],
  ["Far East", "Southeast Asia"],
  ["Mediterranean", "Northwest Europe"],
  ["Northwest Europe", "West Africa"],
  ["Latin America", "Northwest Europe"],
  ["Northwest Europe", "US East Coast"],
  ["US Gulf", "Far East"],
  ["Oceania", "Far East"],
  ["Indian Subcontinent", "Middle East"],
];

interface VesselSpec {
  rows: number;
  baseCapacity: number;
  coatingMix: string[];
  heatedShare: number;
  lanes: number[];
}

// One spec per ship, V1 to V12: tank rows, sizes, linings, heating and trade lanes.
const VESSEL_SPECS: VesselSpec[] = [
  { rows: 8, baseCapacity: 1200, coatingMix: ["stainless_steel", "stainless_steel", "epoxy", "phenolic_epoxy"], heatedShare: 0.5, lanes: [0, 1, 11] },
  { rows: 10, baseCapacity: 1500, coatingMix: ["stainless_steel", "zinc_silicate", "phenolic_epoxy", "epoxy", "marineline"], heatedShare: 0.4, lanes: [5, 8, 1] },
  { rows: 6, baseCapacity: 900, coatingMix: ["stainless_steel"], heatedShare: 0.35, lanes: [11, 9, 0] },
  { rows: 12, baseCapacity: 1700, coatingMix: ["zinc_silicate", "zinc_silicate", "phenolic_epoxy", "stainless_steel", "epoxy"], heatedShare: 0.3, lanes: [3, 4, 14] },
  { rows: 9, baseCapacity: 1300, coatingMix: ["stainless_steel", "marineline", "epoxy", "zinc_silicate"], heatedShare: 0.45, lanes: [6, 7, 13] },
  { rows: 11, baseCapacity: 1600, coatingMix: ["zinc_silicate", "phenolic_epoxy", "epoxy"], heatedShare: 0.25, lanes: [2, 10, 12] },
  { rows: 7, baseCapacity: 1000, coatingMix: ["stainless_steel", "stainless_steel", "marineline"], heatedShare: 0.4, lanes: [8, 9] },
  { rows: 10, baseCapacity: 1400, coatingMix: ["epoxy", "phenolic_epoxy", "stainless_steel"], heatedShare: 0.6, lanes: [5, 6] },
  { rows: 8, baseCapacity: 1250, coatingMix: ["stainless_steel", "zinc_silicate"], heatedShare: 0.35, lanes: [3, 12] },
  { rows: 9, baseCapacity: 1350, coatingMix: ["zinc_silicate", "stainless_steel", "phenolic_epoxy"], heatedShare: 0.3, lanes: [0, 2] },
  { rows: 12, baseCapacity: 1800, coatingMix: ["stainless_steel", "phenolic_epoxy", "epoxy", "zinc_silicate"], heatedShare: 0.4, lanes: [4, 14, 7] },
  { rows: 6, baseCapacity: 1100, coatingMix: ["stainless_steel", "epoxy"], heatedShare: 0.5, lanes: [10, 1] },
];

const FLAGS = ["Norway", "Liberia", "Marshall Islands", "Singapore", "Malta", "Netherlands", "Bahamas"];
const YARDS = ["Hyundai Mipo", "Shin Kurushima", "Fukuoka Shipbuilding", "Usuki Shipyard", "Guangzhou Shipyard International", "Kitanihon Shipbuilding"];
const MANAGERS = ["Harbourline Ship Management", "Northsea Technical Services", "Bluefin Marine Management"];
const SURVEYORS = ["Inspectorate", "Saybolt Marine", "Intertek Caleb Brett", "SGS Marine", "AmSpec"];

type TankRow = typeof s.tanks.$inferInsert;
type ProductRow = typeof s.products.$inferInsert & { id: number };

interface VoyageCtx {
  loaded: Map<string, { category: CategoryCode; needsHeating: boolean; heatSensitive: boolean; heated: boolean }>;
}

export async function seed(url?: string) {
  faker.seed(20261212);
  const { db, sql } = createDb(url);
  const t0 = Date.now();

  // ---------- Reference data ----------
  await db.insert(s.coatings).values([...COATINGS]);
  await db.insert(s.cargoCategories).values(CATEGORIES.map((c) => ({ ...c })));
  const compat = buildCompatibilityRules();
  await db.insert(s.compatibilityRules).values(compat);
  await db.insert(s.adjacencyRules).values(buildAdjacencyRules());
  const compatMap = new Map(compat.map((r) => [`${r.previousCategory}>${r.nextCategory}`, r]));
  const adjForbidden = new Set(
    buildAdjacencyRules()
      .filter((r) => !r.canBeAdjacent)
      .flatMap((r) => [`${r.categoryA}|${r.categoryB}`, `${r.categoryB}|${r.categoryA}`]),
  );

  const products: ProductRow[] = PRODUCTS.map((p, i) => ({
    id: i + 1,
    name: p[0],
    categoryCode: p[1],
    unNumber: p[2],
    imoShipType: p[3],
    marpolCategory: p[4],
    specificGravity: p[5],
    flashPointC: p[6],
    needsHeating: p[7],
    heatSensitive: p[8],
    minTempC: p[9],
    maxTempC: p[10],
    allowedCoatings: p[11],
    description: describeProduct(p[0], p[1]),
  }));
  await db.insert(s.products).values(products);

  const ports = PORTS.map((p, i) => ({
    id: i + 1,
    unlocode: p[0],
    name: p[1],
    country: p[2],
    countryCode: p[3],
    region: p[4],
    timezone: p[5],
    latitude: p[6],
    longitude: p[7],
    maxDraftM: p[8],
    hasCleaningFacility: p[9],
    notes: chance(0.25) ? pick(["Pilotage compulsory.", "Night berthing restricted.", "Tidal window for deep-draft ships.", "Vapour return required at chemical berths."]) : null,
  }));
  await db.insert(s.ports).values(ports);
  const portsByRegion = new Map<string, typeof ports>();
  for (const p of ports) portsByRegion.set(p.region, [...(portsByRegion.get(p.region) ?? []), p]);

  const terminals: (typeof s.terminals.$inferInsert & { id: number })[] = [];
  for (const p of ports) {
    const n = int(1, 4);
    for (let i = 0; i < n; i++) {
      terminals.push({
        id: terminals.length + 1,
        portId: p.id,
        name: `${p.name} ${pick(["Chemical", "Liquid Bulk", "Tank", "Product", "Jetty"])} Terminal ${i + 1}`,
        operator: pick(TERMINAL_OPERATORS),
        berths: int(1, 8),
        maxLoaM: pick([150, 170, 185, 200, 230]),
        categoriesHandled: faker.helpers.arrayElements(CATEGORIES.map((c) => c.code), { min: 3, max: 8 }),
      });
    }
  }
  await db.insert(s.terminals).values(terminals);

  // ---------- Users ----------
  const hash = await bcrypt.hash("tankwise", 8);
  const fixedUsers = [
    { email: "admin@tankwise.test", name: "Asha Admin", role: "admin" as const },
    { email: "planner@tankwise.test", name: "Pranav Planner", role: "planner" as const },
    { email: "ops@tankwise.test", name: "Olivia Operations", role: "operations" as const },
    { email: "commercial@tankwise.test", name: "Chen Commercial", role: "commercial" as const },
    { email: "viewer@tankwise.test", name: "Vikram Viewer", role: "viewer" as const },
  ];
  const roles = ["planner", "operations", "commercial", "viewer"] as const;
  const users = [
    ...fixedUsers,
    ...Array.from({ length: 13 }, () => {
      const first = faker.person.firstName();
      const last = faker.person.lastName();
      return { email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@tankwise.test", name: `${first} ${last}`, role: pick(roles) };
    }),
  ].map((u, i) => ({
    id: i + 1,
    ...u,
    passwordHash: hash,
    active: i < 5 || chance(0.85),
    lastLoginAt: addHours(SEED_TODAY, -int(1, 24 * 40)),
    createdAt: addDays(SEED_TODAY, -int(200, 700)),
  }));
  const uniqueUsers = users.filter((u, i) => users.findIndex((x) => x.email === u.email) === i);
  await db.insert(s.users).values(uniqueUsers);
  const opsUserIds = uniqueUsers.filter((u) => u.role === "operations").map((u) => u.id);
  const commercialUserIds = uniqueUsers.filter((u) => u.role === "commercial" || u.role === "planner").map((u) => u.id);

  // ---------- Fleet ----------
  const vessels = VESSEL_SPECS.map((spec, i) => {
    const home = pick(portsByRegion.get(LANES[spec.lanes[0]!]![0])!);
    return {
      id: `V${i + 1}`,
      name: VESSEL_NAMES[i]!,
      imoNumber: String(9_400_000 + int(10_000, 99_999)),
      flag: pick(FLAGS),
      builtYear: int(2008, 2023),
      shipyard: pick(YARDS),
      dwt: Math.round((spec.rows * 2 * spec.baseCapacity * 1.05) / 100) * 100,
      loaM: 100 + spec.rows * 8 + int(0, 9),
      beamM: 18 + Math.round(spec.rows * 1.1),
      draftM: Number((7.5 + spec.rows * 0.32).toFixed(2)),
      iceClass: chance(0.3) ? pick(["1A", "1B", "1C"]) : null,
      status: i === 8 ? ("drydock" as const) : i === 11 ? ("laid_up" as const) : ("active" as const),
      homePortId: home.id,
      manager: pick(MANAGERS),
      captain: `Capt. ${faker.person.fullName()}`,
      crewCount: int(18, 26),
    };
  });
  await db.insert(s.vessels).values(vessels);

  const tanks: TankRow[] = [];
  const adjacency: { tankId: string; adjacentTankId: string }[] = [];
  vessels.forEach((v, vi) => {
    const spec = VESSEL_SPECS[vi]!;
    for (let row = 1; row <= spec.rows; row++) {
      // Tanks near the bow and stern are smaller because the hull narrows.
      const taper = row === 1 ? 0.65 : row === spec.rows ? 0.8 : row === 2 ? 0.85 : 1;
      const capacity = Math.round((spec.baseCapacity * taper * faker.number.float({ min: 0.92, max: 1.08 })) / 10) * 10;
      const coating = pick(spec.coatingMix);
      const heated = chance(spec.heatedShare);
      for (const side of ["port", "starboard"] as const) {
        const code = `${row}${side === "port" ? "P" : "S"}`;
        tanks.push({
          id: `${v.id}-${code}`,
          vesselId: v.id,
          code,
          row,
          side,
          // Port and starboard tanks in a row are built as a pair: same size, coating and heating.
          capacityM3: capacity,
          coatingCode: coating,
          heatingAvailable: heated,
          inService: true,
          outOfServiceReason: null,
        });
      }
    }
  });
  for (const t of tanks) {
    const neighbours = tanks.filter(
      (o) => o.vesselId === t.vesselId && o.id !== t.id && ((o.row === t.row && o.side !== t.side) || (o.side === t.side && Math.abs(o.row - t.row) === 1)),
    );
    for (const n of neighbours) adjacency.push({ tankId: t.id!, adjacentTankId: n.id! });
  }
  const neighboursOf = new Map<string, string[]>();
  for (const a of adjacency) neighboursOf.set(a.tankId, [...(neighboursOf.get(a.tankId) ?? []), a.adjacentTankId]);

  // ---------- Customers ----------
  const customers = Array.from({ length: 48 }, (_, i) => {
    const segment = SEGMENTS[i % SEGMENTS.length]!;
    const contact = faker.person.fullName();
    const name = `${faker.company.name().replace(/,.*$/, "")} ${pick(segmentSuffix(segment))}`;
    return {
      id: i + 1,
      name,
      country: pick(ports).country,
      segment,
      contactName: contact,
      contactEmail: `${contact.split(" ")[0]!.toLowerCase().replace(/[^a-z]/g, "")}@${name.split(" ")[0]!.toLowerCase().replace(/[^a-z]/g, "")}.example`,
      phone: faker.phone.number({ style: "international" }),
      paymentTermsDays: pick([15, 30, 30, 45, 60]),
      creditLimitUsd: pick([250_000, 500_000, 750_000, 1_000_000, 2_000_000, 5_000_000]),
      active: chance(0.92),
      createdAt: addDays(SEED_TODAY, -int(400, 1500)),
    };
  });
  const uniqueCustomers = customers.filter((c, i) => customers.findIndex((x) => x.name === c.name) === i);
  await db.insert(s.customers).values(uniqueCustomers);
  const activeCustomers = uniqueCustomers.filter((c) => c.active);
  const productsByCategory = new Map<CategoryCode, ProductRow[]>();
  for (const p of products) productsByCategory.set(p.categoryCode as CategoryCode, [...(productsByCategory.get(p.categoryCode as CategoryCode) ?? []), p]);

  // ---------- Voyages, port calls, orders, tank history, cleanings, manifests ----------
  const voyages: (typeof s.voyages.$inferInsert & { id: number })[] = [];
  const portCalls: (typeof s.portCalls.$inferInsert & { id: number })[] = [];
  const orders: (typeof s.cargoOrders.$inferInsert & { id: number })[] = [];
  const history: (typeof s.tankCargoHistory.$inferInsert)[] = [];
  const cleanings: (typeof s.tankCleanings.$inferInsert)[] = [];
  const manifests: (typeof s.manifests.$inferInsert & { id: number })[] = [];
  const manifestLines: (typeof s.manifestLines.$inferInsert)[] = [];
  const lastCategory = new Map<string, CategoryCode>();

  // Every tank starts with a known previous cargo from before the data set begins.
  for (const t of tanks) {
    const eligible = products.filter((p) => p.allowedCoatings.includes(t.coatingCode) && (!p.needsHeating || t.heatingAvailable));
    lastCategory.set(t.id!, pick(eligible).categoryCode as CategoryCode);
  }

  const firstStart = new Date("2025-01-04T00:00:00Z");
  const lastStart = new Date("2027-02-20T00:00:00Z");

  for (const [vi, v] of vessels.entries()) {
    const spec = VESSEL_SPECS[vi]!;
    const vTanks = tanks.filter((t) => t.vesselId === v.id);
    let start = addDays(firstStart, int(0, 25));
    let seq = 0;
    const stopAt = v.status === "laid_up" ? new Date("2026-06-01") : lastStart;
    while (start < stopAt) {
      // The drydock ship has a gap in its schedule around today.
      if (v.status === "drydock" && start > addDays(SEED_TODAY, -35) && start < addDays(SEED_TODAY, 25)) {
        start = addDays(SEED_TODAY, 25);
        continue;
      }
      seq++;
      const duration = int(26, 44);
      const end = addDays(start, duration);
      const status = end < SEED_TODAY ? "completed" : start <= SEED_TODAY ? "in_progress" : "planned";
      const voyageId = voyages.length + 1;
      const voyageNumber = `${v.id}-${start.getUTCFullYear()}-${String(seq).padStart(2, "0")}`;
      // A few planned voyages get cancelled. Their orders go back to open.
      const cancelled = status === "planned" && chance(0.1);
      voyages.push({
        id: voyageId,
        vesselId: v.id,
        voyageNumber,
        status: cancelled ? "cancelled" : status,
        startDate: isoDate(start),
        endDate: isoDate(end),
        notes: chance(0.15) ? pick(["Weather routing advised.", "Charterer requested nitrogen blanket.", "Crew change at first load port.", "Owner's inspection planned."]) : null,
      });

      // Port calls: 1–3 load ports, sometimes a bunkering stop, then 1–3 discharge ports.
      const lane = LANES[pick(spec.lanes)]!;
      const loadPorts = faker.helpers.arrayElements(portsByRegion.get(lane[0])!, { min: 1, max: 3 });
      const dischargePorts = faker.helpers.arrayElements(portsByRegion.get(lane[1])!, { min: 1, max: 3 });
      const calls: { port: (typeof ports)[number]; purpose: "load" | "discharge" | "bunkering" }[] = [
        ...loadPorts.map((port) => ({ port, purpose: "load" as const })),
        ...(chance(0.25) ? [{ port: pick(ports.filter((p) => ["AEFJR", "SGSIN", "NLRTM", "GRPIR"].includes(p.unlocode))), purpose: "bunkering" as const }] : []),
        ...dischargePorts.map((port) => ({ port, purpose: "discharge" as const })),
      ];
      const loadCallIds = new Map<number, number>();
      const dischargeCallTimes = new Map<number, Date | null>();
      const loadCallTimes = new Map<number, Date>();
      let clock = addHours(start, int(0, 12));
      // Sized so the last port call ends before the voyage's end date: at most 12 h to the
      // first call, 48 h per call, and legs of up to 1.1 × legHours in between.
      const legHours = (duration * 24 - 12 - calls.length * 48) / (Math.max(1, calls.length - 1) * 1.1);
      calls.forEach((c, ci) => {
        const eta = clock;
        const etd = addHours(eta, int(18, 48));
        const happened = etd < SEED_TODAY;
        const terminal = terminals.filter((t) => t.portId === c.port.id);
        const id = portCalls.length + 1;
        const ata = happened || eta < SEED_TODAY ? addHours(eta, int(-6, 20)) : null;
        portCalls.push({
          id,
          voyageId,
          portId: c.port.id,
          terminalId: terminal.length ? pick(terminal).id : null,
          sequence: ci + 1,
          purpose: c.purpose,
          eta,
          etd,
          ata,
          atd: happened ? addHours(etd, int(-4, 24)) : null,
        });
        if (c.purpose === "load") {
          loadCallIds.set(c.port.id, id);
          loadCallTimes.set(c.port.id, ata ?? eta);
        }
        if (c.purpose === "discharge") dischargeCallTimes.set(c.port.id, happened ? addHours(etd, int(-4, 24)) : null);
        clock = addHours(etd, legHours * faker.number.float({ min: 0.6, max: 1.1 }));
      });

      // Orders on this voyage. Completed and in-progress voyages get real tank allocations.
      const allocate = status !== "planned";
      const ctx: VoyageCtx = { loaded: new Map() };
      const available = vTanks.filter((t) => t.inService);
      const totalCap = available.reduce((a, t) => a + t.capacityM3, 0);
      const targetFill = faker.number.float({ min: allocate ? 0.68 : 0.25, max: allocate ? 0.95 : 0.6 });
      let filled = 0;
      let attempts = 0;
      const sideVolume = { port: 0, starboard: 0 };
      const voyageOrderIds: number[] = [];
      const manifestByLoadPort = new Map<number, { orderId: number; tankId: string; volume: number }[]>();
      while (filled < totalCap * targetFill && attempts < 60) {
        attempts++;
        const customer = pick(activeCustomers);
        const category = pick(SEGMENT_CATEGORIES[customer.segment as keyof typeof SEGMENT_CATEGORIES]);
        const product = pick(productsByCategory.get(category)!);
        const desired = Math.round(int(800, 6500) / 50) * 50;
        const loadPort = pick(loadPorts);
        const dischargePort = pick(dischargePorts);
        let placed = 0;
        const placements: { tankId: string; volume: number }[] = [];
        if (allocate) {
          const candidates = faker.helpers.shuffle(available.filter((t) => !ctx.loaded.has(t.id!)));
          const tried = new Set<string>();
          while (placed < desired) {
            // Fill the lighter side first, so the ship stays balanced port to starboard.
            const lighter = sideVolume.port <= sideVolume.starboard ? "port" : "starboard";
            const t = candidates.find((c) => !tried.has(c.id!) && c.side === lighter) ?? candidates.find((c) => !tried.has(c.id!));
            if (!t) break;
            tried.add(t.id!);
            if (!canLoad(t, product, ctx, lastCategory, compatMap, adjForbidden, neighboursOf)) continue;
            const vol = Math.min(t.capacityM3 - int(0, Math.round(t.capacityM3 * 0.06)), desired - placed + 200);
            if (vol < t.capacityM3 * 0.35 && placements.length > 0) continue;
            // Balance rule: once over half full, port and starboard differ by at most 20% of the load.
            const nextPort = sideVolume.port + (t.side === "port" ? vol : 0);
            const nextStarboard = sideVolume.starboard + (t.side === "starboard" ? vol : 0);
            const nextTotal = nextPort + nextStarboard;
            if (nextTotal > totalCap / 2 && Math.abs(nextPort - nextStarboard) > 0.2 * nextTotal) continue;
            ctx.loaded.set(t.id!, { category, needsHeating: product.needsHeating!, heatSensitive: product.heatSensitive!, heated: product.needsHeating! });
            placements.push({ tankId: t.id!, volume: vol });
            sideVolume[t.side!] += vol;
            placed += vol;
          }
          if (placed === 0) continue;
        } else {
          // Commercial only books cargo that the ship has at least one suitable tank for.
          const carriable = available.some((t) => product.allowedCoatings!.includes(t.coatingCode!) && (!product.needsHeating || t.heatingAvailable));
          if (!carriable) continue;
          placed = desired;
        }
        const volume = Math.round(placed);
        const orderId = orders.length + 1;
        const laycanStart = addDays(loadCallTimes.get(loadPort.id) ?? start, -int(0, 3));
        orders.push({
          id: orderId,
          reference: "",
          customerId: customer.id,
          productId: product.id,
          volumeM3: volume,
          freightRateUsdPerM3: Number((BASE_RATE[category] * faker.number.float({ min: 0.82, max: 1.22 })).toFixed(2)),
          loadPortId: loadPort.id,
          dischargePortId: dischargePort.id,
          laycanStart: isoDate(laycanStart),
          laycanEnd: isoDate(addDays(laycanStart, int(3, 7))),
          status: status === "completed" ? "delivered" : status === "in_progress" ? "loaded" : cancelled ? "open" : "planned",
          priority: chance(0.15) ? "high" : chance(0.15) ? "low" : "normal",
          voyageId: cancelled ? null : voyageId,
          notes: chance(0.12) ? pick(["Nitrogen padding required.", "Customer surveyor to attend loading.", "First foot sample before full load.", "Heating log to be shared daily.", "Kosher certificate required."]) : null,
          createdById: pick(commercialUserIds),
          createdAt: addDays(laycanStart, -int(10, 45)),
          updatedAt: addDays(laycanStart, int(0, 30) < 15 ? -int(1, 9) : int(1, 20)),
        });
        voyageOrderIds.push(orderId);
        filled += volume;

        for (const pl of placements) {
          const tank = vTanks.find((t) => t.id === pl.tankId)!;
          const prev = lastCategory.get(pl.tankId)!;
          const loadedAt = loadCallTimes.get(loadPort.id) ?? start;
          const r = compatMap.get(`${prev}>${category}`)!;
          if (r.cleaningLevel !== "none") {
            cleanings.push({
              tankId: pl.tankId,
              voyageId,
              portId: loadPort.hasCleaningFacility ? loadPort.id : pick(ports.filter((p) => p.hasCleaningFacility)).id,
              fromCategory: prev,
              toCategory: category,
              level: r.cleaningLevel,
              costUsd: Math.round(r.cleaningCostUsd * faker.number.float({ min: 0.9, max: 1.15 })),
              hours: Math.max(1, r.cleaningHours + int(-1, 3)),
              status: chance(0.015) ? "failed" : "completed",
              performedAt: addHours(loadedAt, -r.cleaningHours - int(4, 30)),
              surveyor: pick(SURVEYORS),
              notes: chance(0.08) ? pick(["Wall wash test passed first time.", "Second wash needed after chloride test.", "Hydrocarbon test within limits.", "Tank inspected by charterer's surveyor."]) : null,
            });
          }
          history.push({
            tankId: pl.tankId,
            voyageId,
            cargoOrderId: orderId,
            productId: product.id,
            categoryCode: category,
            volumeM3: Math.round(pl.volume),
            loadedAt,
            dischargedAt: dischargeCallTimes.get(dischargePort.id) ?? null,
          });
          lastCategory.set(pl.tankId, category);
          void tank;
          const list = manifestByLoadPort.get(loadPort.id) ?? [];
          list.push({ orderId, tankId: pl.tankId, volume: Math.round(pl.volume) });
          manifestByLoadPort.set(loadPort.id, list);
        }
      }

      // One cargo manifest per load port call.
      let mSeq = 0;
      for (const [portId, lines] of manifestByLoadPort) {
        mSeq++;
        const callId = loadCallIds.get(portId)!;
        const call = portCalls.find((c) => c.id === callId)!;
        const issued = call.atd != null;
        const id = manifests.length + 1;
        manifests.push({
          id,
          reference: `MF-${voyageNumber}-${String(mSeq).padStart(2, "0")}`,
          voyageId,
          portCallId: callId,
          status: issued ? (chance(0.01) ? "void" : "issued") : "draft",
          issuedAt: issued ? call.atd : null,
          issuedById: issued ? pick(opsUserIds) : null,
          createdAt: addHours(call.eta as Date, -int(12, 72)),
        });
        lines.forEach((l, li) =>
          manifestLines.push({
            manifestId: id,
            cargoOrderId: l.orderId,
            tankId: l.tankId,
            volumeM3: l.volume,
            billOfLading: `BL-${voyageNumber}-${String(mSeq).padStart(2, "0")}${String(li + 1).padStart(2, "0")}`,
          }),
        );
      }

      start = addDays(end, int(2, 7));
    }
  }

  // Open orders waiting for a ship: the next ~10 weeks of demand.
  // Most follow the route of a planned voyage: they load at one of its load ports, discharge at a
  // later discharge port, and their load dates cover the ship's arrival. The rest fit no voyage.
  const plannedVoyages = voyages.filter((v) => v.status === "planned");
  for (let i = 0; i < 240; i++) {
    const customer = pick(activeCustomers);
    const category = pick(SEGMENT_CATEGORIES[customer.segment as keyof typeof SEGMENT_CATEGORIES]);
    const product = pick(productsByCategory.get(category)!);
    const lane = pick(LANES);
    let loadPortId = pick(portsByRegion.get(lane[0])!).id;
    let dischargePortId = pick(portsByRegion.get(lane[1])!).id;
    let laycanStart = addDays(SEED_TODAY, int(3, 75));
    if (i < 190 && plannedVoyages.length > 0) {
      const voyage = plannedVoyages[i % plannedVoyages.length]!;
      const calls = portCalls.filter((c) => c.voyageId === voyage.id).sort((a, b) => a.sequence! - b.sequence!);
      const loadCall = pick(calls.filter((c) => c.purpose === "load"));
      const dischargeCall = pick(calls.filter((c) => c.purpose === "discharge" && c.sequence! > loadCall.sequence!));
      loadPortId = loadCall.portId!;
      dischargePortId = dischargeCall.portId!;
      const eta = loadCall.eta as Date;
      laycanStart = addDays(new Date(`${isoDate(eta)}T00:00:00Z`), -int(0, 3));
    }
    orders.push({
      id: orders.length + 1,
      reference: "",
      customerId: customer.id,
      productId: product.id,
      volumeM3: Math.round(int(600, 7000) / 50) * 50,
      freightRateUsdPerM3: Number((BASE_RATE[category] * faker.number.float({ min: 0.82, max: 1.25 })).toFixed(2)),
      loadPortId,
      dischargePortId,
      laycanStart: isoDate(laycanStart),
      laycanEnd: isoDate(addDays(laycanStart, int(3, 8))),
      status: "open",
      priority: chance(0.18) ? "high" : chance(0.12) ? "low" : "normal",
      voyageId: null,
      notes: chance(0.1) ? pick(["Customer flexible on load date.", "Part cargo acceptable.", "Needs food-grade certificate.", "Rate open to negotiation."]) : null,
      createdById: pick(commercialUserIds),
      createdAt: addDays(SEED_TODAY, -int(0, 30)),
      updatedAt: addDays(SEED_TODAY, -int(0, 5)),
    });
  }
  // Cancelled orders scattered through history.
  for (let i = 0; i < 90; i++) {
    const customer = pick(uniqueCustomers);
    const category = pick(SEGMENT_CATEGORIES[customer.segment as keyof typeof SEGMENT_CATEGORIES]);
    const product = pick(productsByCategory.get(category)!);
    const lane = pick(LANES);
    const laycanStart = addDays(firstStart, int(0, 700));
    orders.push({
      id: orders.length + 1,
      reference: "",
      customerId: customer.id,
      productId: product.id,
      volumeM3: Math.round(int(600, 6000) / 50) * 50,
      freightRateUsdPerM3: Number((BASE_RATE[category] * faker.number.float({ min: 0.8, max: 1.2 })).toFixed(2)),
      loadPortId: pick(portsByRegion.get(lane[0])!).id,
      dischargePortId: pick(portsByRegion.get(lane[1])!).id,
      laycanStart: isoDate(laycanStart),
      laycanEnd: isoDate(addDays(laycanStart, int(3, 7))),
      status: "cancelled",
      priority: "normal",
      voyageId: null,
      notes: `Cancelled: ${pick(["customer withdrew", "no suitable ship in laycan", "cargo not ready", "rate not agreed", "terminal unavailable"])}.`,
      createdById: pick(commercialUserIds),
      createdAt: addDays(laycanStart, -int(10, 40)),
      updatedAt: addDays(laycanStart, -int(0, 9)),
    });
  }

  // Nothing can be created or updated after "today".
  const minDate = (a: Date, b: Date) => (a < b ? a : b);
  for (const o of orders) {
    o.createdAt = minDate(o.createdAt as Date, addHours(SEED_TODAY, -int(1, 72)));
    o.updatedAt = minDate(o.updatedAt as Date, SEED_TODAY);
    if ((o.updatedAt as Date) < (o.createdAt as Date)) o.updatedAt = o.createdAt;
  }

  // References follow creation order, like a real numbering sequence.
  const byCreated = [...orders].sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  const counters = new Map<string, number>();
  for (const o of byCreated) {
    const yy = String((o.createdAt as Date).getUTCFullYear()).slice(2);
    const n = (counters.get(yy) ?? 0) + 1;
    counters.set(yy, n);
    o.reference = `CO-${yy}-${String(n).padStart(5, "0")}`;
  }

  // Two tanks are out of service today, as they would be in a real fleet.
  for (const [id, reason] of [
    ["V4-7S", "Heating coil leak found during survey. Repair booked at next port."],
    ["V2-3P", "Coating damage. Awaiting recoating at drydock."],
    ["V7-1P", "Cargo pump overhaul."],
  ] as const) {
    const t = tanks.find((x) => x.id === id);
    if (t) {
      t.inService = false;
      t.outOfServiceReason = reason;
    }
  }

  await insertChunked(db, s.tanks, tanks);
  await insertChunked(db, s.tankAdjacency, adjacency);
  await insertChunked(db, s.voyages, voyages);
  await insertChunked(db, s.portCalls, portCalls);
  await insertChunked(db, s.cargoOrders, orders);
  await insertChunked(db, s.tankCargoHistory, history);
  await insertChunked(db, s.tankCleanings, cleanings);
  await insertChunked(db, s.manifests, manifests);
  await insertChunked(db, s.manifestLines, manifestLines);

  // ---------- Certificates and inspections ----------
  const certs: (typeof s.vesselCertificates.$inferInsert)[] = [];
  const inspections: (typeof s.inspections.$inferInsert)[] = [];
  for (const v of vessels) {
    for (const [type, issuer, years] of CERTIFICATE_TYPES) {
      // Spread expiry dates so a few fall due in the next 90 days.
      const expires = addDays(SEED_TODAY, chance(0.12) ? int(5, 90) : int(91, years * 365));
      certs.push({
        vesselId: v.id,
        type,
        issuedBy: issuer === "Flag State" ? `${v.flag} Maritime Authority` : issuer,
        issuedOn: isoDate(addDays(expires, -years * 365)),
        expiresOn: isoDate(expires),
        reference: `${type.split(" ").map((w) => w[0]).join("").replace(/[^A-Z]/g, "")}-${v.id}-${int(1000, 9999)}`,
      });
    }
    const n = int(4, 8);
    for (let i = 0; i < n; i++) {
      const type = pick(["SIRE", "CDI", "PSC", "class_survey", "internal"] as const);
      const obs = type === "internal" ? int(0, 4) : int(0, 9);
      inspections.push({
        vesselId: v.id,
        type,
        portId: pick(ports).id,
        inspectedOn: isoDate(addDays(SEED_TODAY, -int(10, 700))),
        inspector: type === "PSC" ? "Port State Control" : `${faker.person.fullName()} (${pick(["OCIMF accredited", "CDI accredited", "Class surveyor", "Superintendent"])})`,
        observations: obs,
        detained: type === "PSC" && obs > 7 && chance(0.4),
        summary: obs === 0 ? "No observations." : `${obs} observation${obs > 1 ? "s" : ""}: ${faker.helpers.arrayElements(["cargo hose test records", "mooring line condition", "ECDIS familiarisation", "tank atmosphere logs", "fire damper maintenance", "garbage record book", "PPE storage", "gas detector calibration"], { min: 1, max: Math.min(3, obs) }).join(", ")}.`,
      });
    }
  }
  await insertChunked(db, s.vesselCertificates, certs);
  await insertChunked(db, s.inspections, inspections);

  // ---------- Activity log ----------
  const activity: (typeof s.activityLog.$inferInsert)[] = [];
  const recentOrders = orders.filter((o) => (o.createdAt as Date) > addDays(SEED_TODAY, -45));
  for (const o of recentOrders) {
    activity.push({ userId: o.createdById!, entityType: "cargo_order", entityId: String(o.id), action: "created", summary: `Created ${o.reference}: ${o.volumeM3.toLocaleString("en-US")} m³ of ${products[o.productId - 1]!.name}`, createdAt: o.createdAt as Date });
    if (o.status === "cancelled") activity.push({ userId: o.createdById!, entityType: "cargo_order", entityId: String(o.id), action: "cancelled", summary: `Cancelled ${o.reference}`, createdAt: o.updatedAt as Date });
    if (o.status === "planned") activity.push({ userId: pick(commercialUserIds), entityType: "cargo_order", entityId: String(o.id), action: "status_changed", summary: `Assigned ${o.reference} to ${voyages[o.voyageId! - 1]!.voyageNumber}`, createdAt: addDays(o.createdAt as Date, int(1, 5)) });
  }
  for (const m of manifests.filter((m) => m.issuedAt && (m.issuedAt as Date) > addDays(SEED_TODAY, -45))) {
    activity.push({ userId: m.issuedById!, entityType: "manifest", entityId: String(m.id), action: "issued", summary: `Issued manifest ${m.reference}`, createdAt: m.issuedAt as Date });
  }
  for (const t of tanks.filter((t) => !t.inService)) {
    activity.push({ userId: opsUserIds[0]!, entityType: "tank", entityId: t.id!, action: "out_of_service", summary: `Took tank ${t.id} out of service: ${t.outOfServiceReason}`, createdAt: addDays(SEED_TODAY, -int(1, 12)) });
  }
  activity.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  await insertChunked(db, s.activityLog, activity.filter((a) => (a.createdAt as Date) <= SEED_TODAY));

  // Explicit ids were used above, so move every sequence past the highest id.
  for (const table of ["users", "ports", "terminals", "products", "customers", "voyages", "port_calls", "cargo_orders", "manifests"]) {
    await db.execute(rawSql.raw(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT MAX(id) FROM ${table}))`));
  }

  await sql.end();
  const counts = { vessels: vessels.length, tanks: tanks.length, ports: ports.length, customers: uniqueCustomers.length, voyages: voyages.length, portCalls: portCalls.length, orders: orders.length, tankHistory: history.length, cleanings: cleanings.length, manifests: manifests.length, manifestLines: manifestLines.length };
  console.log(`Seeded in ${((Date.now() - t0) / 1000).toFixed(1)}s`, counts);
  return counts;
}

/** Whether a historical load would have been safe. Mirrors the rules in the problem statement. */
function canLoad(
  t: TankRow,
  p: ProductRow,
  ctx: VoyageCtx,
  lastCategory: Map<string, CategoryCode>,
  compat: Map<string, { allowed: boolean }>,
  adjForbidden: Set<string>,
  neighboursOf: Map<string, string[]>,
): boolean {
  if (!p.allowedCoatings.includes(t.coatingCode)) return false;
  if (p.needsHeating && !t.heatingAvailable) return false;
  const prev = lastCategory.get(t.id!)!;
  if (!compat.get(`${prev}>${p.categoryCode}`)?.allowed) return false;
  for (const n of neighboursOf.get(t.id!) ?? []) {
    const other = ctx.loaded.get(n);
    if (!other) continue;
    if (adjForbidden.has(`${p.categoryCode}|${other.category}`)) return false;
    if (p.needsHeating && other.heatSensitive) return false;
    if (p.heatSensitive && other.heated) return false;
    if (p.categoryCode === "solvent" && other.heated) return false;
    if (p.needsHeating && other.category === "solvent") return false;
  }
  return true;
}

async function insertChunked<T extends Record<string, unknown>>(db: Db, table: Parameters<Db["insert"]>[0], rows: T[], size = 1000) {
  for (let i = 0; i < rows.length; i += size) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(table).values(rows.slice(i, i + size) as any);
  }
}

function segmentSuffix(segment: string): string[] {
  switch (segment) {
    case "Petrochemicals":
      return ["Petrochemicals", "Chemicals", "Polymers"];
    case "Agrochemicals":
      return ["Agro", "Fertilisers", "Crop Science"];
    case "Food & beverage":
      return ["Foods", "Dairy", "Nutrition"];
    case "Oleochemicals":
      return ["Oleo", "Oils & Fats", "Refining"];
    case "Spirits":
      return ["Distillers", "Spirits", "Beverages"];
    case "Commodity trading":
      return ["Trading", "Commodities", "Resources"];
    default:
      return ["Industries", "Chemicals", "Materials"];
  }
}

function describeProduct(name: string, category: CategoryCode): string {
  const cat = CATEGORIES.find((c) => c.code === category)!;
  return `${name}. ${cat.description}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await seed();
}
