// Display labels and badge variants for the enums the API returns.
import type { CleaningLevel, CleaningStatus, ManifestStatus, OrderPriority, OrderStatus, PortCallPurpose, Role, VesselStatus, VoyageStatus } from "@/api/types";

export type BadgeVariant = "default" | "secondary" | "success" | "warning" | "destructive" | "info" | "outline" | "ghost" | "teal" | "violet" | "orange" | "gold" | "pink";

export const ORDER_STATUSES: OrderStatus[] = ["open", "planned", "loaded", "delivered", "cancelled"];
export const ORDER_PRIORITIES: OrderPriority[] = ["low", "normal", "high"];
export const VOYAGE_STATUSES: VoyageStatus[] = ["planned", "in_progress", "completed", "cancelled"];
export const VESSEL_STATUSES: VesselStatus[] = ["active", "drydock", "laid_up", "sold"];
export const MANIFEST_STATUSES: ManifestStatus[] = ["draft", "issued", "void"];
export const CLEANING_LEVELS: CleaningLevel[] = ["none", "light", "standard", "full"];
export const CLEANING_STATUSES: CleaningStatus[] = ["scheduled", "completed", "failed"];
export const ROLES: Role[] = ["admin", "planner", "operations", "commercial", "viewer"];

export const statusVariant: Record<string, BadgeVariant> = {
  // orders
  open: "info",
  planned: "violet",
  loaded: "teal",
  delivered: "success",
  cancelled: "secondary",
  // voyages
  in_progress: "info",
  completed: "success",
  // vessels
  active: "success",
  drydock: "warning",
  laid_up: "secondary",
  sold: "ghost",
  // manifests
  draft: "warning",
  issued: "success",
  void: "secondary",
  // cleanings
  scheduled: "info",
  failed: "destructive",
};

export const priorityVariant: Record<OrderPriority, BadgeVariant> = { low: "secondary", normal: "outline", high: "orange" };

export const cleaningVariant: Record<CleaningLevel, BadgeVariant> = { none: "success", light: "teal", standard: "warning", full: "orange" };

export const purposeLabel: Record<PortCallPurpose, string> = {
  load: "Load",
  discharge: "Discharge",
  load_discharge: "Load and discharge",
  bunkering: "Bunkering",
  cleaning: "Tank cleaning",
};

export const roleLabel: Record<Role, string> = {
  admin: "Administrator",
  planner: "Cargo planner",
  operations: "Operations",
  commercial: "Commercial",
  viewer: "Viewer",
};
