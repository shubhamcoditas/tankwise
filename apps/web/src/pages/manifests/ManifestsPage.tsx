import { useNavigate } from "react-router";
import { Page, PageHeader } from "@coditas-ai/sunset-ui";
import { useManifests } from "@/api/manifests";
import { useVessels } from "@/api/vessels";
import type { ManifestRow } from "@/api/types";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatVolume, humanize } from "@/lib/format";
import { MANIFEST_STATUSES } from "@/lib/labels";
import { useListState } from "@/lib/useListState";

const columns: Column<ManifestRow>[] = [
  { key: "ref", header: "Manifest", sortKey: "reference", render: (m) => <strong className="tw-mono">{m.reference}</strong> },
  { key: "voyage", header: "Voyage", render: (m) => <>{m.voyageNumber}<div className="tw-muted tw-small">{m.vesselName}</div></> },
  { key: "port", header: "Load port", render: (m) => m.portName },
  { key: "lines", header: "Lines", align: "numeric", render: (m) => m.lineCount },
  { key: "volume", header: "Volume", align: "numeric", render: (m) => formatVolume(m.totalVolumeM3) },
  { key: "created", header: "Created", sortKey: "createdAt", render: (m) => formatDate(m.createdAt) },
  { key: "issued", header: "Issued", sortKey: "issuedAt", render: (m) => (m.issuedAt ? formatDate(m.issuedAt) : <span className="tw-muted">Not yet</span>) },
  { key: "status", header: "Status", sortKey: "status", render: (m) => <StatusBadge status={m.status} /> },
];

export function ManifestsPage() {
  const list = useListState(["status", "vesselId"] as const, { sort: "createdAt", order: "desc" });
  const query = useManifests(list.query);
  const vessels = useVessels({ pageSize: 200, sort: "name" });
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Manifests" description="The cargo list for each loading port call, with a bill of lading per tank." />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search manifest or voyage" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Status" allLabel="All statuses" value={list.filters.status} onChange={(v) => list.setFilter("status", v)} options={MANIFEST_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
            <FilterSelect label="Vessel" allLabel="All vessels" value={list.filters.vesselId} onChange={(v) => list.setFilter("vesselId", v)} options={(vessels.data?.data ?? []).map((v) => ({ value: v.id, label: v.name }))} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(m) => m.id}
            loading={query.isFetching}
            onRowClick={(m) => navigate(`/manifests/${m.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "manifests" }}
          />
        </ListCard>
      </Page>
    </>
  );
}
