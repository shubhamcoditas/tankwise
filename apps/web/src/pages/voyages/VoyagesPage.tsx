import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, Page, PageHeader } from "@coditas-ai/sunset-ui";
import { PlusIcon } from "@phosphor-icons/react";
import { useVessels } from "@/api/vessels";
import { useVoyages } from "@/api/voyages";
import type { VoyageRow } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable, type Column } from "@/components/DataTable";
import { DateFilter, FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateRange, formatNumber, formatUsdCompact, formatVolume, humanize } from "@/lib/format";
import { VOYAGE_STATUSES } from "@/lib/labels";
import { useListState } from "@/lib/useListState";
import { VoyageFormDialog } from "./VoyageFormDialog";

const columns: Column<VoyageRow>[] = [
  {
    key: "number",
    header: "Voyage",
    sortKey: "voyageNumber",
    render: (v) => (
      <>
        <strong className="tw-mono">{v.voyageNumber}</strong>
        <div className="tw-muted tw-small">{v.vesselName}</div>
      </>
    ),
  },
  { key: "status", header: "Status", sortKey: "status", render: (v) => <StatusBadge status={v.status} /> },
  { key: "dates", header: "Dates", sortKey: "startDate", render: (v) => <span className="tw-nowrap">{formatDateRange(v.startDate, v.endDate)}</span> },
  { key: "route", header: "Route", minWidth: 220, wrap: true, render: (v) => (v.route?.length ? <span className="tw-small">{v.route.join(" → ")}</span> : <span className="tw-muted">No port calls yet</span>) },
  { key: "calls", header: "Calls", align: "numeric", render: (v) => v.portCallCount },
  { key: "orders", header: "Orders", align: "numeric", render: (v) => formatNumber(v.orderCount) },
  { key: "volume", header: "Volume", align: "numeric", render: (v) => formatVolume(v.volumeM3) },
  { key: "freight", header: "Freight", align: "numeric", render: (v) => formatUsdCompact(v.freightUsd) },
];

export function VoyagesPage() {
  const list = useListState(["status", "vesselId", "from", "to"] as const, { sort: "startDate", order: "desc" });
  const query = useVoyages(list.query);
  const vessels = useVessels({ pageSize: 200, sort: "name" });
  const { can } = useAuth();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Voyages"
        description="Each voyage is one ship's trip: its port calls and the cargo it carries."
        actions={
          can("planner", "operations") && (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon /> Plan voyage
            </Button>
          )
        }
      />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search voyage number or vessel" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Status" allLabel="All statuses" value={list.filters.status} onChange={(v) => list.setFilter("status", v)} options={VOYAGE_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
            <FilterSelect label="Vessel" allLabel="All vessels" value={list.filters.vesselId} onChange={(v) => list.setFilter("vesselId", v)} options={(vessels.data?.data ?? []).map((v) => ({ value: v.id, label: v.name }))} />
            <DateFilter label="From" value={list.filters.from} onChange={(v) => list.setFilter("from", v)} />
            <DateFilter label="to" value={list.filters.to} onChange={(v) => list.setFilter("to", v)} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(v) => v.id}
            loading={query.isFetching}
            onRowClick={(v) => navigate(`/voyages/${v.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "voyages" }}
          />
        </ListCard>
      </Page>
      {creating && <VoyageFormDialog onClose={() => setCreating(false)} onSaved={(v) => navigate(`/voyages/${v.id}`)} />}
    </>
  );
}
