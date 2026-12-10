import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------

export const userRole = pgEnum("user_role", ["admin", "planner", "operations", "commercial", "viewer"]);
export const vesselStatus = pgEnum("vessel_status", ["active", "drydock", "laid_up", "sold"]);
export const tankSide = pgEnum("tank_side", ["port", "starboard"]);
export const orderStatus = pgEnum("order_status", ["open", "planned", "loaded", "delivered", "cancelled"]);
export const orderPriority = pgEnum("order_priority", ["low", "normal", "high"]);
export const voyageStatus = pgEnum("voyage_status", ["planned", "in_progress", "completed", "cancelled"]);
export const portCallPurpose = pgEnum("port_call_purpose", ["load", "discharge", "load_discharge", "bunkering", "cleaning"]);
export const manifestStatus = pgEnum("manifest_status", ["draft", "issued", "void"]);
export const cleaningLevel = pgEnum("cleaning_level", ["none", "light", "standard", "full"]);
export const cleaningStatus = pgEnum("cleaning_status", ["scheduled", "completed", "failed"]);
export const inspectionType = pgEnum("inspection_type", ["SIRE", "CDI", "PSC", "class_survey", "internal"]);

// ---------- Users ----------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: userRole("role").notNull().default("viewer"),
  passwordHash: text("password_hash").notNull(),
  active: boolean("active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Reference data ----------

/** Tank linings. A cargo lists the coatings it accepts. */
export const coatings = pgTable("coatings", {
  code: text("code").primaryKey(), // e.g. stainless_steel
  name: text("name").notNull(),
  description: text("description").notNull(),
});

/** Cargo categories. The safety rules are written per category. */
export const cargoCategories = pgTable("cargo_categories", {
  code: text("code").primaryKey(), // e.g. acid, edible_oil
  name: text("name").notNull(),
  edible: boolean("edible").notNull().default(false),
  description: text("description").notNull(),
  colour: text("colour").notNull(), // hex, used for chips and charts
});

export const ports = pgTable("ports", {
  id: serial("id").primaryKey(),
  unlocode: text("unlocode").notNull().unique(), // e.g. NLRTM
  name: text("name").notNull(),
  country: text("country").notNull(),
  countryCode: text("country_code").notNull(),
  region: text("region").notNull(),
  timezone: text("timezone").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  maxDraftM: numeric("max_draft_m", { precision: 5, scale: 2, mode: "number" }).notNull(),
  hasCleaningFacility: boolean("has_cleaning_facility").notNull().default(false),
  notes: text("notes"),
});

export const terminals = pgTable(
  "terminals",
  {
    id: serial("id").primaryKey(),
    portId: integer("port_id").notNull().references(() => ports.id),
    name: text("name").notNull(),
    operator: text("operator").notNull(),
    berths: integer("berths").notNull(),
    maxLoaM: integer("max_loa_m").notNull(),
    categoriesHandled: text("categories_handled").array().notNull(), // cargo category codes
  },
  (t) => [index("terminals_port_idx").on(t.portId)],
);

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  categoryCode: text("category_code").notNull().references(() => cargoCategories.code),
  unNumber: text("un_number"), // null for non-hazardous cargo
  imoShipType: integer("imo_ship_type"), // 1, 2 or 3 (IBC Code), null when not regulated
  marpolCategory: text("marpol_category"), // X, Y, Z, OS
  specificGravity: numeric("specific_gravity", { precision: 5, scale: 3, mode: "number" }).notNull(),
  flashPointC: integer("flash_point_c"),
  needsHeating: boolean("needs_heating").notNull().default(false),
  heatSensitive: boolean("heat_sensitive").notNull().default(false),
  minTempC: integer("min_temp_c"),
  maxTempC: integer("max_temp_c"),
  allowedCoatings: text("allowed_coatings").array().notNull(), // coating codes
  description: text("description"),
});

// ---------- Safety rules ----------

/** What it takes to load `nextCategory` into a tank that last held `previousCategory`. */
export const compatibilityRules = pgTable(
  "compatibility_rules",
  {
    previousCategory: text("previous_category").notNull().references(() => cargoCategories.code),
    nextCategory: text("next_category").notNull().references(() => cargoCategories.code),
    allowed: boolean("allowed").notNull(),
    cleaningLevel: cleaningLevel("cleaning_level").notNull(),
    cleaningCostUsd: integer("cleaning_cost_usd").notNull(),
    cleaningHours: integer("cleaning_hours").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.previousCategory, t.nextCategory] })],
);

/** Pairs of categories that may or may not sit in tanks that share a wall. Stored once per pair (a <= b). */
export const adjacencyRules = pgTable(
  "adjacency_rules",
  {
    categoryA: text("category_a").notNull().references(() => cargoCategories.code),
    categoryB: text("category_b").notNull().references(() => cargoCategories.code),
    canBeAdjacent: boolean("can_be_adjacent").notNull(),
    reason: text("reason").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.categoryA, t.categoryB] })],
);

// ---------- Fleet ----------

export const vessels = pgTable("vessels", {
  id: text("id").primaryKey(), // e.g. V1
  name: text("name").notNull(),
  imoNumber: text("imo_number").notNull().unique(),
  flag: text("flag").notNull(),
  builtYear: integer("built_year").notNull(),
  shipyard: text("shipyard").notNull(),
  dwt: integer("dwt").notNull(),
  loaM: numeric("loa_m", { precision: 6, scale: 2, mode: "number" }).notNull(),
  beamM: numeric("beam_m", { precision: 5, scale: 2, mode: "number" }).notNull(),
  draftM: numeric("draft_m", { precision: 5, scale: 2, mode: "number" }).notNull(),
  iceClass: text("ice_class"),
  status: vesselStatus("status").notNull().default("active"),
  homePortId: integer("home_port_id").references(() => ports.id),
  manager: text("manager").notNull(),
  captain: text("captain").notNull(),
  crewCount: integer("crew_count").notNull(),
});

export const tanks = pgTable(
  "tanks",
  {
    id: text("id").primaryKey(), // globally unique, e.g. V1-3P
    vesselId: text("vessel_id").notNull().references(() => vessels.id),
    code: text("code").notNull(), // e.g. 3P (row 3, port side)
    row: integer("row").notNull(), // 1 is nearest the bow
    side: tankSide("side").notNull(),
    capacityM3: integer("capacity_m3").notNull(),
    coatingCode: text("coating_code").notNull().references(() => coatings.code),
    heatingAvailable: boolean("heating_available").notNull().default(false),
    inService: boolean("in_service").notNull().default(true),
    outOfServiceReason: text("out_of_service_reason"),
  },
  (t) => [uniqueIndex("tanks_vessel_code_idx").on(t.vesselId, t.code), index("tanks_vessel_idx").on(t.vesselId)],
);

/** Tanks that share a wall. Stored in both directions. */
export const tankAdjacency = pgTable(
  "tank_adjacency",
  {
    tankId: text("tank_id").notNull().references(() => tanks.id),
    adjacentTankId: text("adjacent_tank_id").notNull().references(() => tanks.id),
  },
  (t) => [primaryKey({ columns: [t.tankId, t.adjacentTankId] })],
);

export const vesselCertificates = pgTable(
  "vessel_certificates",
  {
    id: serial("id").primaryKey(),
    vesselId: text("vessel_id").notNull().references(() => vessels.id),
    type: text("type").notNull(), // e.g. "Certificate of Fitness (IBC)"
    issuedBy: text("issued_by").notNull(),
    issuedOn: date("issued_on").notNull(),
    expiresOn: date("expires_on").notNull(),
    reference: text("reference").notNull(),
  },
  (t) => [index("certs_vessel_idx").on(t.vesselId)],
);

export const inspections = pgTable(
  "inspections",
  {
    id: serial("id").primaryKey(),
    vesselId: text("vessel_id").notNull().references(() => vessels.id),
    type: inspectionType("type").notNull(),
    portId: integer("port_id").references(() => ports.id),
    inspectedOn: date("inspected_on").notNull(),
    inspector: text("inspector").notNull(),
    observations: integer("observations").notNull(),
    detained: boolean("detained").notNull().default(false),
    summary: text("summary").notNull(),
  },
  (t) => [index("inspections_vessel_idx").on(t.vesselId)],
);

// ---------- Commercial ----------

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  country: text("country").notNull(),
  segment: text("segment").notNull(), // e.g. "Petrochemicals", "Food & beverage"
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  phone: text("phone").notNull(),
  paymentTermsDays: integer("payment_terms_days").notNull(),
  creditLimitUsd: integer("credit_limit_usd").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cargoOrders = pgTable(
  "cargo_orders",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(), // e.g. CO-24-00123
    customerId: integer("customer_id").notNull().references(() => customers.id),
    productId: integer("product_id").notNull().references(() => products.id),
    volumeM3: integer("volume_m3").notNull(),
    freightRateUsdPerM3: numeric("freight_rate_usd_per_m3", { precision: 8, scale: 2, mode: "number" }).notNull(),
    loadPortId: integer("load_port_id").notNull().references(() => ports.id),
    dischargePortId: integer("discharge_port_id").notNull().references(() => ports.id),
    laycanStart: date("laycan_start").notNull(),
    laycanEnd: date("laycan_end").notNull(),
    status: orderStatus("status").notNull().default("open"),
    priority: orderPriority("priority").notNull().default("normal"),
    voyageId: integer("voyage_id").references(() => voyages.id),
    notes: text("notes"),
    createdById: integer("created_by_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("orders_status_idx").on(t.status),
    index("orders_customer_idx").on(t.customerId),
    index("orders_voyage_idx").on(t.voyageId),
    index("orders_laycan_idx").on(t.laycanStart),
  ],
);

// ---------- Operations ----------

export const voyages = pgTable(
  "voyages",
  {
    id: serial("id").primaryKey(),
    vesselId: text("vessel_id").notNull().references(() => vessels.id),
    voyageNumber: text("voyage_number").notNull().unique(), // e.g. V1-2026-04
    status: voyageStatus("status").notNull().default("planned"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    notes: text("notes"),
  },
  (t) => [index("voyages_vessel_idx").on(t.vesselId), index("voyages_status_idx").on(t.status)],
);

export const portCalls = pgTable(
  "port_calls",
  {
    id: serial("id").primaryKey(),
    voyageId: integer("voyage_id").notNull().references(() => voyages.id),
    portId: integer("port_id").notNull().references(() => ports.id),
    terminalId: integer("terminal_id").references(() => terminals.id),
    sequence: integer("sequence").notNull(),
    purpose: portCallPurpose("purpose").notNull(),
    eta: timestamp("eta", { withTimezone: true }).notNull(),
    etd: timestamp("etd", { withTimezone: true }).notNull(),
    ata: timestamp("ata", { withTimezone: true }),
    atd: timestamp("atd", { withTimezone: true }),
  },
  (t) => [index("port_calls_voyage_idx").on(t.voyageId), index("port_calls_port_idx").on(t.portId)],
);

/** What a tank has carried. The newest row per tank is its "previous cargo". */
export const tankCargoHistory = pgTable(
  "tank_cargo_history",
  {
    id: serial("id").primaryKey(),
    tankId: text("tank_id").notNull().references(() => tanks.id),
    voyageId: integer("voyage_id").references(() => voyages.id),
    cargoOrderId: integer("cargo_order_id").references(() => cargoOrders.id),
    productId: integer("product_id").notNull().references(() => products.id),
    categoryCode: text("category_code").notNull().references(() => cargoCategories.code),
    volumeM3: integer("volume_m3").notNull(),
    loadedAt: timestamp("loaded_at", { withTimezone: true }).notNull(),
    dischargedAt: timestamp("discharged_at", { withTimezone: true }),
  },
  (t) => [index("tank_history_tank_idx").on(t.tankId, t.loadedAt)],
);

export const tankCleanings = pgTable(
  "tank_cleanings",
  {
    id: serial("id").primaryKey(),
    tankId: text("tank_id").notNull().references(() => tanks.id),
    voyageId: integer("voyage_id").references(() => voyages.id),
    portId: integer("port_id").references(() => ports.id),
    fromCategory: text("from_category").notNull().references(() => cargoCategories.code),
    toCategory: text("to_category").notNull().references(() => cargoCategories.code),
    level: cleaningLevel("level").notNull(),
    costUsd: integer("cost_usd").notNull(),
    hours: integer("hours").notNull(),
    status: cleaningStatus("status").notNull(),
    performedAt: timestamp("performed_at", { withTimezone: true }).notNull(),
    surveyor: text("surveyor"),
    notes: text("notes"),
  },
  (t) => [index("cleanings_tank_idx").on(t.tankId), index("cleanings_performed_idx").on(t.performedAt)],
);

export const manifests = pgTable(
  "manifests",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(), // e.g. MF-V1-2026-04-01
    voyageId: integer("voyage_id").notNull().references(() => voyages.id),
    portCallId: integer("port_call_id").notNull().references(() => portCalls.id),
    status: manifestStatus("status").notNull().default("draft"),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    issuedById: integer("issued_by_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("manifests_voyage_idx").on(t.voyageId)],
);

export const manifestLines = pgTable(
  "manifest_lines",
  {
    id: serial("id").primaryKey(),
    manifestId: integer("manifest_id").notNull().references(() => manifests.id, { onDelete: "cascade" }),
    cargoOrderId: integer("cargo_order_id").notNull().references(() => cargoOrders.id),
    tankId: text("tank_id").notNull().references(() => tanks.id),
    volumeM3: integer("volume_m3").notNull(),
    billOfLading: text("bill_of_lading").notNull(),
  },
  (t) => [index("manifest_lines_manifest_idx").on(t.manifestId)],
);

/** Activity feed shown on the dashboard. */
export const activityLog = pgTable(
  "activity_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    entityType: text("entity_type").notNull(), // e.g. cargo_order, voyage
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(), // e.g. created, updated, status_changed
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_created_idx").on(t.createdAt)],
);
