import { Badge } from "@coditas-ai/sunset-ui";
import { humanize } from "@/lib/format";
import { priorityVariant, statusVariant } from "@/lib/labels";
import type { OrderPriority } from "@/api/types";

/** A status from any resource (order, voyage, vessel, manifest, cleaning) as a coloured badge. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={statusVariant[status] ?? "secondary"} dot>
      {humanize(status)}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: OrderPriority }) {
  return <Badge variant={priorityVariant[priority]}>{humanize(priority)}</Badge>;
}
