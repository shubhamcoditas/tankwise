import { Badge, Page, PageHeader, StatCard, StatCardRow } from "@coditas-ai/sunset-ui";
import { useCleanings } from "@/api/cleanings";
import { useVessels } from "@/api/vessels";
import type { Cleaning } from "@/api/types";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { DateFilter, FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatNumber, formatUsd, humanize } from "@/lib/format";
import { CLEANING_LEVELS, CLEANING_STATUSES, cleaningVariant } from "@/lib/labels";
import { useListState } from "@/lib/useListState";

/** Hourly charge for a ship waiting on a tank wash. Matches the business rule used in planning. */
export const CLEANING_HOURLY_CHARGE_USD = 200;

const columns: Column<Cleaning>[] = [
  { key: "date", header: "Date", sortKey: "performedAt", render: (c) => <span className="tw-nowrap">{formatDate(c.performedAt)}</span> },
  { key: "tank", header: "Tank", render: (c) => <><strong>{c.tankCode ?? c.tankId}</strong><div className="tw-muted tw-small">{c.vesselName}</div></> },
  { key: "port", header: "Port", render: (c) => c.portName ?? "At sea" },
  { key: "from", header: "From", render: (c) => <CategoryChip code={c.fromCategory} /> },
  { key: "to", header: "To", render: (c) => <CategoryChip code={c.toCategory} /> },
  { key: "level", header: "Level", sortKey: "level", render: (c) => <Badge variant={cleaningVariant[c.level]}>{humanize(c.level)}</Badge> },
  { key: "hours", header: "Hours", sortKey: "hours", align: "numeric", render: (c) => c.hours },
  { key: "cost", header: "Cost", sortKey: "costUsd", align: "numeric", render: (c) => formatUsd(c.costUsd) },
  { key: "status", header: "Status", render: (c) => <StatusBadge status={c.status} /> },
  { key: "surveyor", header: "Surveyor", render: (c) => c.surveyor ?? <span className="tw-muted">—</span> },
];

export function CleaningsPage() {
  const list = useListState(["vesselId", "level", "status", "from", "to"] as const, { sort: "performedAt", order: "desc" });
  const query = useCleanings(list.query);
  const vessels = useVessels({ pageSize: 200, sort: "name" });
  const totals = query.data?.totals;

  return (
    <>
      <PageHeader title="Tank cleanings" description="Every tank wash between cargoes, with what it cost in money and time.">
        <StatCardRow wrap>
          <StatCard value={formatNumber(query.data?.total)} label="Cleanings" description="Matching the filters" loading={!query.data} />
          <StatCard value={formatUsd(totals?.costUsd)} label="Cleaning cost" description="Washing and chemicals" loading={!query.data} />
          <StatCard value={formatNumber(totals?.hours)} label="Hours" description="Ship time spent cleaning" loading={!query.data} />
          <StatCard
            value={totals ? formatUsd(totals.costUsd + totals.hours * CLEANING_HOURLY_CHARGE_USD) : "—"}
            label="Total with time charge"
            description={`Cost plus $${CLEANING_HOURLY_CHARGE_USD} per hour`}
            loading={!query.data}
          />
        </StatCardRow>
      </PageHeader>
      <Page>
        <ListCard>
          <ListFilters activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Vessel" allLabel="All vessels" value={list.filters.vesselId} onChange={(v) => list.setFilter("vesselId", v)} options={(vessels.data?.data ?? []).map((v) => ({ value: v.id, label: v.name }))} />
            <FilterSelect label="Level" allLabel="All levels" value={list.filters.level} onChange={(v) => list.setFilter("level", v)} options={CLEANING_LEVELS.map((l) => ({ value: l, label: humanize(l) }))} />
            <FilterSelect label="Status" allLabel="All statuses" value={list.filters.status} onChange={(v) => list.setFilter("status", v)} options={CLEANING_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
            <DateFilter label="From" value={list.filters.from} onChange={(v) => list.setFilter("from", v)} />
            <DateFilter label="to" value={list.filters.to} onChange={(v) => list.setFilter("to", v)} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(c) => c.id}
            loading={query.isFetching}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            rowHighlight={(c) => (c.status === "failed" ? "destructive" : undefined)}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "cleanings" }}
          />
        </ListCard>
      </Page>
    </>
  );
}
