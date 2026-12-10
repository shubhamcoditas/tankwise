import { useNavigate } from "react-router";
import { Badge, Page, PageHeader } from "@coditas-ai/sunset-ui";
import { useReference } from "@/api/dashboard";
import { usePorts } from "@/api/ports";
import type { PortRow } from "@/api/types";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { useListState } from "@/lib/useListState";

const columns: Column<PortRow>[] = [
  {
    key: "name",
    header: "Port",
    sortKey: "name",
    minWidth: 180,
    render: (p) => (
      <>
        <strong>{p.name}</strong>
        <div className="tw-muted tw-small tw-mono">{p.unlocode}</div>
      </>
    ),
  },
  { key: "country", header: "Country", sortKey: "country", render: (p) => p.country },
  { key: "region", header: "Region", sortKey: "region", render: (p) => p.region },
  { key: "draft", header: "Max draft", sortKey: "maxDraftM", align: "numeric", render: (p) => `${p.maxDraftM} m` },
  { key: "terminals", header: "Terminals", align: "numeric", render: (p) => p.terminalCount },
  { key: "calls", header: "Upcoming calls", align: "numeric", render: (p) => p.upcomingCalls },
  { key: "cleaning", header: "Tank cleaning", render: (p) => (p.hasCleaningFacility ? <Badge variant="teal">Available</Badge> : <span className="tw-muted">No</span>) },
  { key: "tz", header: "Time zone", render: (p) => <span className="tw-small">{p.timezone}</span> },
];

export function PortsPage() {
  const list = useListState(["region", "hasCleaningFacility"] as const, { sort: "name" });
  const query = usePorts(list.query);
  const { data: ref } = useReference();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Ports" description="Load and discharge ports, their terminals and the ships due in." />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search port, country or UN/LOCODE" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Region" allLabel="All regions" value={list.filters.region} onChange={(v) => list.setFilter("region", v)} options={(ref?.regions ?? []).map((r) => ({ value: r, label: r }))} />
            <FilterSelect
              label="Tank cleaning"
              allLabel="Any cleaning facility"
              value={list.filters.hasCleaningFacility}
              onChange={(v) => list.setFilter("hasCleaningFacility", v)}
              options={[
                { value: "true", label: "Has cleaning facility" },
                { value: "false", label: "No cleaning facility" },
              ]}
            />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(p) => p.id}
            loading={query.isFetching}
            onRowClick={(p) => navigate(`/ports/${p.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "ports" }}
          />
        </ListCard>
      </Page>
    </>
  );
}
