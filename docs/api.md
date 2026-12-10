# Tankwise API

Base path `/api`. JSON in and out. Field names are camelCase. Dates are ISO strings (`2026-03-14` for a date, full ISO for a timestamp).

Every route except `POST /api/auth/login` and `GET /api/health` needs `Authorization: Bearer <token>`.

## Conventions

**Lists** take `page` (from 1), `pageSize` (default 25, max 200), `q` (free text search), `sort` (a field name) and `order` (`asc` or `desc`), plus the filters listed per route. They return:

```json
{ "data": [], "total": 1234, "page": 1, "pageSize": 25 }
```

**Errors** return a status code and:

```json
{ "error": { "code": "not_found", "message": "Cargo order 999 not found" } }
```

Codes: `bad_request` (400, with `details` from validation), `unauthorized` (401), `forbidden` (403), `not_found` (404), `conflict` (409).

**Roles**: `admin`, `planner`, `operations`, `commercial`, `viewer`. Viewers can only read. Only admins manage users and rules.

## Auth

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` |
| GET | `/auth/me` | | `user` |

`user` is `{ id, email, name, role }`.

## Dashboard

`GET /dashboard` returns:

```ts
{
  stats: { activeVessels, totalCapacityM3, openOrders, openVolumeM3, voyagesInProgress, freightYtdUsd, cleaningCostYtdUsd },
  revenueByMonth: { month: "2026-01", freightUsd, cleaningUsd }[],   // last 12 months
  ordersByStatus: { status, count }[],
  volumeByCategory: { categoryCode, name, colour, volumeM3 }[],      // delivered + loaded, last 12 months
  upcomingPortCalls: { id, voyageId, voyageNumber, vesselId, vesselName, portId, portName, purpose, eta }[], // next 10
  expiringCertificates: { id, vesselId, vesselName, type, expiresOn }[], // within 90 days
  recentActivity: Activity[]                                          // last 15
}
```

## Reference data

`GET /reference` returns `{ coatings: { code, name, description }[], categories: { code, name, edible, description, colour }[], regions: string[], segments: string[] }`.

## Vessels and tanks

| Method | Path | Notes |
|---|---|---|
| GET | `/vessels` | Filters: `status`. Rows add `tankCount`, `totalCapacityM3`, `tanksOutOfService`, `homePortName`, `currentVoyage: { id, voyageNumber } \| null` |
| GET | `/vessels/:id` | Vessel plus `homePort`, `stats: { tankCount, totalCapacityM3, availableCapacityM3, tanksOutOfService, heatedTanks, voyagesCompleted, freightYtdUsd }`, `currentVoyage` |
| GET | `/vessels/:id/tanks` | All tanks (no paging), each with `adjacentTankIds: string[]` and `lastCargo: { productId, productName, categoryCode, loadedAt, dischargedAt } \| null` |
| GET | `/vessels/:id/voyages` | List |
| GET | `/vessels/:id/certificates` | Array, each with `daysToExpiry` |
| GET | `/vessels/:id/inspections` | Array, with `portName` |
| GET | `/tanks/:id` | Tank plus `vesselName`, `adjacentTanks: { id, code }[]`, `history: TankHistory[]` (newest first), `cleanings: Cleaning[]` |
| PATCH | `/tanks/:id` | `{ inService: boolean, outOfServiceReason?: string }`. Reason is required when `inService` is false. Planner, operations or admin |

Vessel fields: `id, name, imoNumber, flag, builtYear, shipyard, dwt, loaM, beamM, draftM, iceClass, status, homePortId, manager, captain, crewCount`.

Tank fields: `id, vesselId, code, row, side ("port" | "starboard"), capacityM3, coatingCode, heatingAvailable, inService, outOfServiceReason`.

## Ports

| Method | Path | Notes |
|---|---|---|
| GET | `/ports` | Filters: `region`, `hasCleaningFacility`. Rows add `terminalCount`, `upcomingCalls` |
| GET | `/ports/:id` | Port plus `terminals[]`, `upcomingPortCalls[]` (same shape as dashboard), `stats: { loadingOrders, dischargingOrders, callsLast12Months }` |
| PATCH | `/ports/:id` | `{ maxDraftM?, hasCleaningFacility?, notes? }`. Admin or operations |

Port fields: `id, unlocode, name, country, countryCode, region, timezone, latitude, longitude, maxDraftM, hasCleaningFacility, notes`.

## Products

| Method | Path | Notes |
|---|---|---|
| GET | `/products` | Filters: `category`, `needsHeating`, `heatSensitive`, `coating` (accepts this coating) |
| GET | `/products/:id` | Product plus `category`, `compatibility: { asNext: Rule[], asPrevious: Rule[] }` for its category, `stats: { ordersLast12Months, volumeLast12MonthsM3 }` |

Product fields: `id, name, categoryCode, unNumber, imoShipType, marpolCategory, specificGravity, flashPointC, needsHeating, heatSensitive, minTempC, maxTempC, allowedCoatings, description`.

## Customers

| Method | Path | Notes |
|---|---|---|
| GET | `/customers` | Filters: `segment`, `active`. Rows add `orderCount`, `openOrders`, `freightLast12MonthsUsd` |
| GET | `/customers/:id` | Customer plus `stats: { orderCount, openOrders, freightLast12MonthsUsd, volumeLast12MonthsM3 }` |
| POST | `/customers` | Create. Commercial or admin |
| PATCH | `/customers/:id` | Partial update. Commercial or admin |

Customer fields: `id, name, country, segment, contactName, contactEmail, phone, paymentTermsDays, creditLimitUsd, active, createdAt`.

## Cargo orders

| Method | Path | Notes |
|---|---|---|
| GET | `/orders` | Filters: `status` (comma list), `priority`, `customerId`, `productId`, `category`, `loadPortId`, `dischargePortId`, `voyageId`, `laycanFrom`, `laycanTo`. `q` searches reference, customer and product |
| GET | `/orders/:id` | Order plus `customer`, `product`, `loadPort`, `dischargePort`, `voyage`, `manifestLines[]`, `activity[]` |
| POST | `/orders` | `{ customerId, productId, volumeM3, freightRateUsdPerM3, loadPortId, dischargePortId, laycanStart, laycanEnd, priority?, notes? }`. Status starts as `open`. Commercial, planner or admin |
| PATCH | `/orders/:id` | Same fields, partial. Only `open` orders can be edited (409 otherwise) |
| POST | `/orders/:id/cancel` | `{ reason }`. Only `open` or `planned` orders |

List rows: order fields plus `customerName`, `productName`, `categoryCode`, `loadPortName`, `dischargePortName`, `voyageNumber`, `freightUsd` (volume × rate).

Order fields: `id, reference, customerId, productId, volumeM3, freightRateUsdPerM3, loadPortId, dischargePortId, laycanStart, laycanEnd, status, priority, voyageId, notes, createdAt, updatedAt`.

## Voyages

| Method | Path | Notes |
|---|---|---|
| GET | `/voyages` | Filters: `status`, `vesselId`, `from`, `to`. Rows add `vesselName`, `portCallCount`, `orderCount`, `volumeM3`, `freightUsd`, `route` (port names in order) |
| GET | `/voyages/:id` | Voyage plus `vessel`, `portCalls[]` (with `portName`, `terminalName`), `orders[]` (list-row shape), `manifests[]`, `tankLoads: { tankId, tankCode, productName, categoryCode, volumeM3, cargoOrderId }[]`, `stats: { volumeM3, freightUsd, cleaningCostUsd, utilisationPct }` |
| POST | `/voyages` | `{ vesselId, startDate, endDate, notes? }`. Gets the next voyage number. Planner, operations or admin |
| PATCH | `/voyages/:id` | `{ status?, startDate?, endDate?, notes? }` |

## Manifests

| Method | Path | Notes |
|---|---|---|
| GET | `/manifests` | Filters: `status`, `voyageId`, `vesselId`. Rows add `voyageNumber`, `vesselName`, `portName`, `lineCount`, `totalVolumeM3` |
| GET | `/manifests/:id` | Manifest plus `voyage`, `vessel`, `port`, `lines: { id, cargoOrderId, orderReference, productName, categoryCode, customerName, tankId, tankCode, volumeM3, billOfLading }[]` |
| POST | `/manifests/:id/issue` | Draft to issued. Operations or admin |
| POST | `/manifests/:id/void` | Issued or draft to void. Admin |

## Tank cleanings

`GET /cleanings`. Filters: `vesselId`, `tankId`, `level`, `status`, `from`, `to`. Rows: `id, tankId, tankCode, vesselId, vesselName, portName, fromCategory, toCategory, level, costUsd, hours, status, performedAt, surveyor, notes`.

## Safety rules

| Method | Path | Notes |
|---|---|---|
| GET | `/rules/compatibility` | Array of `{ previousCategory, nextCategory, allowed, cleaningLevel, cleaningCostUsd, cleaningHours, updatedAt }`, every pair |
| PUT | `/rules/compatibility/:previous/:next` | `{ allowed, cleaningLevel, cleaningCostUsd, cleaningHours }`. Admin |
| GET | `/rules/adjacency` | Array of `{ categoryA, categoryB, canBeAdjacent, reason, updatedAt }` |
| PUT | `/rules/adjacency/:a/:b` | `{ canBeAdjacent, reason }`. Admin |

## Users

| Method | Path | Notes |
|---|---|---|
| GET | `/users` | Admin. Rows: `id, email, name, role, active, lastLoginAt, createdAt` |
| POST | `/users` | `{ email, name, role, password }`. Admin |
| PATCH | `/users/:id` | `{ name?, role?, active?, password? }`. Admin |

## Activity

`GET /activity?entityType=&entityId=`. List of `{ id, userId, userName, entityType, entityId, action, summary, createdAt }`, newest first.
