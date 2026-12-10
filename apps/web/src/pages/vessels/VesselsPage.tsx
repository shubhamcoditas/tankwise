import { useNavigate } from "react-router";
import { Page, PageHeader } from "@coditas-ai/sunset-ui";
import { useVessels } from "@/api/vessels";
import type { VesselRow } from "@/api/types";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatNumber, formatVolume, humanize } from "@/lib/format";
import { VESSEL_STATUSES } from "@/lib/labels";
import { useListState } from "@/lib/useListState";

const columns: Column<VesselRow>[] = [
  {
    key: "name",
    header: "Vessel",
    sortKey: "name",
    minWidth: 180,
    render: (v) => (
      <>
        <strong>{v.name}</strong>
        <div className="tw-muted tw-small">
          {v.id} · IMO {v.imoNumber}
        </div>
      </>
    ),
  },
  { key: "status", header: "Status", sortKey: "status", render: (v) => <StatusBadge status={v.status} /> },
  { key: "flag", header: "Flag", sortKey: "flag", render: (v) => v.flag },
  { key: "built", header: "Built", sortKey: "builtYear", align: "numeric", render: (v) => v.builtYear },
  { key: "dwt", header: "DWT", sortKey: "dwt", align: "numeric", render: (v) => formatNumber(v.dwt) },
  {
    key: "tanks",
    header: "Tanks",
    align: "numeric",
    render: (v) => (
      <>
        {v.tankCount}
        {v.tanksOutOfService > 0 && <div className="tw-small" style={{ color: "var(--sunset-status-warning)" }}>{v.tanksOutOfService} out of service</div>}
      </>
    ),
  },
  { key: "capacity", header: "Capacity", align: "numeric", render: (v) => formatVolume(v.totalCapacityM3) },
  { key: "voyage", header: "Current voyage", render: (v) => v.currentVoyage?.voyageNumber ?? <span className="tw-muted">In port</span> },
  { key: "home", header: "Home port", render: (v) => v.homePortName ?? "—" },
];

export function VesselsPage() {
  const list = useListState(["status"] as const, { sort: "name" });
  const query = useVessels(list.query);
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Vessels" description="The fleet: every ship, its tanks and where it is now." />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search name, IMO or ID" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Status" allLabel="All statuses" value={list.filters.status} onChange={(v) => list.setFilter("status", v)} options={VESSEL_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(v) => v.id}
            loading={query.isFetching}
            onRowClick={(v) => navigate(`/vessels/${v.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            emptyTitle="No vessels yet"
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "vessels" }}
          />
        </ListCard>
      </Page>
    </>
  );
}
