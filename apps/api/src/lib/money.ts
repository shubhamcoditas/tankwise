// How the company measures what a voyage earns.
//
// Net revenue = freight − cleaning cost − cleaning time charge.
// - Freight: volume carried × the order's rate per m³.
// - Cleaning cost: what the tank washes cost, in USD.
// - Cleaning time charge: every hour spent cleaning costs this much, because the ship is waiting.

export const CLEANING_HOURLY_CHARGE_USD = 200;

export function cleaningTimeChargeUsd(cleaningHours: number): number {
  return cleaningHours * CLEANING_HOURLY_CHARGE_USD;
}

export function netRevenueUsd(freightUsd: number, cleaningCostUsd: number, cleaningHours: number): number {
  return freightUsd - cleaningCostUsd - cleaningTimeChargeUsd(cleaningHours);
}
