import type { OrderRow } from "@/api/types";
import { CategoryChip } from "@/components/CategoryChip";
import type { Column } from "@/components/DataTable";
import { PriorityBadge, StatusBadge } from "@/components/StatusBadge";
import { formatDateRange, formatRate, formatUsd, formatVolume } from "@/lib/format";

/** Order list columns, shared by the orders page, customer page and voyage page. Pass the keys to hide. */
export function orderColumns(hide: string[] = []): Column<OrderRow>[] {
  const all: Column<OrderRow>[] = [
    {
      key: "reference",
      header: "Order",
      sortKey: "reference",
      minWidth: 120,
      render: (o) => (
        <>
          <strong className="tw-mono">{o.reference}</strong>
          {o.priority !== "normal" && (
            <div>
              <PriorityBadge priority={o.priority} />
            </div>
          )}
        </>
      ),
    },
    { key: "customer", header: "Customer", sortKey: "customerName", minWidth: 140, wrap: true, render: (o) => o.customerName },
    {
      key: "product",
      header: "Product",
      sortKey: "productName",
      minWidth: 150,
      wrap: true,
      render: (o) => (
        <>
          {o.productName}
          <div className="tw-small">
            <CategoryChip code={o.categoryCode} />
          </div>
        </>
      ),
    },
    { key: "volume", header: "Volume", sortKey: "volumeM3", align: "numeric", render: (o) => formatVolume(o.volumeM3) },
    {
      key: "freight",
      header: "Freight",
      sortKey: "freightRateUsdPerM3",
      align: "numeric",
      render: (o) => (
        <>
          {formatUsd(o.freightUsd)}
          <div className="tw-muted tw-small">{formatRate(o.freightRateUsdPerM3)}/m³</div>
        </>
      ),
    },
    {
      key: "route",
      header: "Route",
      minWidth: 130,
      render: (o) => (
        <>
          {o.loadPortName}
          <div className="tw-muted tw-small">to {o.dischargePortName}</div>
        </>
      ),
    },
    { key: "laycan", header: "Laycan", sortKey: "laycanStart", render: (o) => <span className="tw-nowrap">{formatDateRange(o.laycanStart, o.laycanEnd)}</span> },
    { key: "voyage", header: "Voyage", render: (o) => o.voyageNumber ?? <span className="tw-muted">—</span> },
    { key: "status", header: "Status", sortKey: "status", render: (o) => <StatusBadge status={o.status} /> },
  ];
  return all.filter((c) => !hide.includes(c.key));
}
