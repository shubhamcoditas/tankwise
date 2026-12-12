// Types that mirror docs/api.md. Keep the two in step: when the API changes, change this file first.

export type Role = "admin" | "planner" | "operations" | "commercial" | "viewer";

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface Paged<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Common list query. Filters are added per resource. */
export interface ListParams {
  page?: number;
  pageSize?: number;
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
}

// ---------- Reference ----------

export interface Coating {
  code: string;
  name: string;
  description: string;
}

export interface CargoCategory {
  code: string;
  name: string;
  edible: boolean;
  description: string;
  colour: string;
}

export interface ReferenceData {
  coatings: Coating[];
  categories: CargoCategory[];
  regions: string[];
  segments: string[];
}

// ---------- Activity ----------

export interface Activity {
  id: number;
  userId: number | null;
  userName: string | null;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
}

// ---------- Dashboard ----------

export interface UpcomingPortCall {
  id: number;
  voyageId: number;
  voyageNumber: string;
  vesselId: string;
  vesselName: string;
  portId: number;
  portName: string;
  purpose: PortCallPurpose;
  eta: string;
}

export interface Dashboard {
  stats: {
    activeVessels: number;
    totalCapacityM3: number;
    openOrders: number;
    openVolumeM3: number;
    voyagesInProgress: number;
    freightYtdUsd: number;
    cleaningCostYtdUsd: number;
  };
  revenueByMonth: { month: string; freightUsd: number; cleaningUsd: number }[];
  ordersByStatus: { status: OrderStatus; count: number }[];
  volumeByCategory: { categoryCode: string; name: string; colour: string; volumeM3: number }[];
  upcomingPortCalls: UpcomingPortCall[];
  expiringCertificates: { id: number; vesselId: string; vesselName: string; type: string; expiresOn: string }[];
  recentActivity: Activity[];
}

// ---------- Fleet ----------

export type VesselStatus = "active" | "drydock" | "laid_up" | "sold";
export type TankSide = "port" | "starboard";

export interface Vessel {
  id: string;
  name: string;
  imoNumber: string;
  flag: string;
  builtYear: number;
  shipyard: string;
  dwt: number;
  loaM: number;
  beamM: number;
  draftM: number;
  iceClass: string | null;
  status: VesselStatus;
  homePortId: number | null;
  manager: string;
  captain: string;
  crewCount: number;
}

export interface VoyageRef {
  id: number;
  voyageNumber: string;
}

export interface VesselRow extends Vessel {
  tankCount: number;
  totalCapacityM3: number;
  tanksOutOfService: number;
  homePortName: string | null;
  currentVoyage: VoyageRef | null;
}

export interface VesselDetail extends Vessel {
  homePort: Port | null;
  stats: {
    tankCount: number;
    totalCapacityM3: number;
    availableCapacityM3: number;
    tanksOutOfService: number;
    heatedTanks: number;
    voyagesCompleted: number;
    freightYtdUsd: number;
  };
  currentVoyage: VoyageRef | null;
}

export interface Tank {
  id: string;
  vesselId: string;
  code: string;
  row: number;
  side: TankSide;
  capacityM3: number;
  coatingCode: string;
  heatingAvailable: boolean;
  inService: boolean;
  outOfServiceReason: string | null;
}

export interface LastCargo {
  productId: number;
  productName: string;
  categoryCode: string;
  loadedAt: string;
  dischargedAt: string | null;
}

export interface TankWithCargo extends Tank {
  adjacentTankIds: string[];
  lastCargo: LastCargo | null;
}

export interface TankHistory {
  id: number;
  tankId: string;
  voyageId: number | null;
  voyageNumber?: string | null;
  cargoOrderId: number | null;
  productId: number;
  productName?: string;
  categoryCode: string;
  volumeM3: number;
  loadedAt: string;
  dischargedAt: string | null;
}

export interface TankDetail extends Tank {
  vesselName: string;
  adjacentTanks: { id: string; code: string }[];
  history: TankHistory[];
  cleanings: Cleaning[];
}

export interface Certificate {
  id: number;
  vesselId: string;
  type: string;
  issuedBy: string;
  issuedOn: string;
  expiresOn: string;
  reference: string;
  daysToExpiry: number;
}

export type InspectionType = "SIRE" | "CDI" | "PSC" | "class_survey" | "internal";

export interface Inspection {
  id: number;
  vesselId: string;
  type: InspectionType;
  portId: number | null;
  portName: string | null;
  inspectedOn: string;
  inspector: string;
  observations: number;
  detained: boolean;
  summary: string;
}

// ---------- Ports ----------

export interface Port {
  id: number;
  unlocode: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  timezone: string;
  latitude: number;
  longitude: number;
  maxDraftM: number;
  hasCleaningFacility: boolean;
  notes: string | null;
}

export interface PortRow extends Port {
  terminalCount: number;
  upcomingCalls: number;
}

export interface Terminal {
  id: number;
  portId: number;
  name: string;
  operator: string;
  berths: number;
  maxLoaM: number;
  categoriesHandled: string[];
}

export interface PortDetail extends Port {
  terminals: Terminal[];
  upcomingPortCalls: UpcomingPortCall[];
  stats: { loadingOrders: number; dischargingOrders: number; callsLast12Months: number };
}

// ---------- Products and rules ----------

export interface Product {
  id: number;
  name: string;
  categoryCode: string;
  unNumber: string | null;
  imoShipType: number | null;
  marpolCategory: string | null;
  specificGravity: number;
  flashPointC: number | null;
  needsHeating: boolean;
  heatSensitive: boolean;
  minTempC: number | null;
  maxTempC: number | null;
  allowedCoatings: string[];
  description: string | null;
}

export type CleaningLevel = "none" | "light" | "standard" | "full";

export interface CompatibilityRule {
  previousCategory: string;
  nextCategory: string;
  allowed: boolean;
  cleaningLevel: CleaningLevel;
  cleaningCostUsd: number;
  cleaningHours: number;
  updatedAt: string;
}

export interface AdjacencyRule {
  categoryA: string;
  categoryB: string;
  canBeAdjacent: boolean;
  reason: string;
  updatedAt: string;
}

export interface ProductDetail extends Product {
  category: CargoCategory;
  compatibility: { asNext: CompatibilityRule[]; asPrevious: CompatibilityRule[] };
  stats: { ordersLast12Months: number; volumeLast12MonthsM3: number };
}

// ---------- Customers ----------

export interface Customer {
  id: number;
  name: string;
  country: string;
  segment: string;
  contactName: string;
  contactEmail: string;
  phone: string;
  paymentTermsDays: number;
  creditLimitUsd: number;
  active: boolean;
  createdAt: string;
}

export interface CustomerRow extends Customer {
  orderCount: number;
  openOrders: number;
  freightLast12MonthsUsd: number;
}

export interface CustomerDetail extends Customer {
  stats: { orderCount: number; openOrders: number; freightLast12MonthsUsd: number; volumeLast12MonthsM3: number };
}

export type CustomerInput = Omit<Customer, "id" | "createdAt">;

// ---------- Orders ----------

export type OrderStatus = "open" | "planned" | "loaded" | "delivered" | "cancelled";
export type OrderPriority = "low" | "normal" | "high";

export interface CargoOrder {
  id: number;
  reference: string;
  customerId: number;
  productId: number;
  volumeM3: number;
  freightRateUsdPerM3: number;
  loadPortId: number;
  dischargePortId: number;
  laycanStart: string;
  laycanEnd: string;
  status: OrderStatus;
  priority: OrderPriority;
  voyageId: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRow extends CargoOrder {
  customerName: string;
  productName: string;
  categoryCode: string;
  loadPortName: string;
  dischargePortName: string;
  voyageNumber: string | null;
  freightUsd: number;
}

export interface ManifestLine {
  id: number;
  manifestId?: number;
  manifestReference?: string;
  cargoOrderId: number;
  orderReference: string;
  productName: string;
  categoryCode: string;
  customerName: string;
  tankId: string;
  tankCode: string;
  volumeM3: number;
  billOfLading: string;
}

export interface OrderDetail extends CargoOrder {
  customer: Customer;
  product: Product;
  loadPort: Port;
  dischargePort: Port;
  voyage: Voyage | null;
  manifestLines: ManifestLine[];
  activity: Activity[];
}

export interface OrderInput {
  customerId: number;
  productId: number;
  volumeM3: number;
  freightRateUsdPerM3: number;
  loadPortId: number;
  dischargePortId: number;
  laycanStart: string;
  laycanEnd: string;
  priority?: OrderPriority;
  notes?: string | null;
}

// ---------- Voyages ----------

export type VoyageStatus = "planned" | "in_progress" | "completed" | "cancelled";
export type PortCallPurpose = "load" | "discharge" | "load_discharge" | "bunkering" | "cleaning";

export interface Voyage {
  id: number;
  vesselId: string;
  voyageNumber: string;
  status: VoyageStatus;
  startDate: string;
  endDate: string;
  notes: string | null;
}

export interface VoyageRow extends Voyage {
  vesselName: string;
  portCallCount: number;
  orderCount: number;
  volumeM3: number;
  freightUsd: number;
  route: string[];
}

export interface PortCall {
  id: number;
  voyageId: number;
  portId: number;
  portName: string;
  terminalId: number | null;
  terminalName: string | null;
  sequence: number;
  purpose: PortCallPurpose;
  eta: string;
  etd: string;
  ata: string | null;
  atd: string | null;
}

export interface TankLoad {
  tankId: string;
  tankCode: string;
  productName: string;
  categoryCode: string;
  volumeM3: number;
  cargoOrderId: number | null;
}

export interface VoyageDetail extends Voyage {
  vessel: Vessel;
  portCalls: PortCall[];
  orders: OrderRow[];
  manifests: ManifestRow[];
  tankLoads: TankLoad[];
  stats: {
    volumeM3: number;
    freightUsd: number;
    cleaningCostUsd: number;
    cleaningHours: number;
    /** cleaningHours × the hourly charge ($200). */
    cleaningTimeChargeUsd: number;
    /** freightUsd − cleaningCostUsd − cleaningTimeChargeUsd. */
    netRevenueUsd: number;
    utilisationPct: number;
  };
}

// ---------- Manifests ----------

export type ManifestStatus = "draft" | "issued" | "void";

export interface Manifest {
  id: number;
  reference: string;
  voyageId: number;
  portCallId: number;
  status: ManifestStatus;
  issuedAt: string | null;
  issuedById: number | null;
  createdAt: string;
}

export interface ManifestRow extends Manifest {
  voyageNumber: string;
  vesselName: string;
  portName: string;
  lineCount: number;
  totalVolumeM3: number;
}

export interface ManifestDetail extends Manifest {
  voyage: Voyage;
  vessel: Vessel;
  port: Port;
  portCall?: PortCall;
  lines: (ManifestLine & { unNumber?: string | null })[];
}

// ---------- Cleanings ----------

/** GET /cleanings adds totals for every row that matches the filters. */
export interface CleaningList extends Paged<Cleaning> {
  totals?: { costUsd: number; hours: number };
}

export type CleaningStatus = "scheduled" | "completed" | "failed";

export interface Cleaning {
  id: number;
  tankId: string;
  tankCode?: string;
  vesselId?: string;
  vesselName?: string;
  portName?: string | null;
  fromCategory: string;
  toCategory: string;
  level: CleaningLevel;
  costUsd: number;
  hours: number;
  status: CleaningStatus;
  performedAt: string;
  surveyor: string | null;
  notes: string | null;
}

// ---------- Users ----------

export interface UserRow extends User {
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
