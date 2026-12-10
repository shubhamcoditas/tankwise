import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, FilterChip, Page, PageHeader, TableCell, TableRow } from "@coditas-ai/sunset-ui";
import { PlusIcon } from "@phosphor-icons/react";
import { useAllCustomers } from "@/api/customers";
import { useReference } from "@/api/dashboard";
import { useOrders } from "@/api/orders";
import { useAllPorts } from "@/api/ports";
import type { OrderStatus } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable } from "@/components/DataTable";
import { DateFilter, FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { formatUsd, formatVolume, humanize } from "@/lib/format";
import { ORDER_STATUSES, statusVariant } from "@/lib/labels";
import { useListState } from "@/lib/useListState";
import { orderColumns } from "./orderColumns";
import { OrderFormDialog } from "./OrderFormDialog";

const FILTERS = ["status", "category", "customerId", "loadPortId", "dischargePortId", "laycanFrom", "laycanTo", "priority"] as const;

export function OrdersPage() {
  const list = useListState(FILTERS, { sort: "laycanStart", order: "desc" });
  const query = useOrders(list.query);
  const { data: ref } = useReference();
  const customers = useAllCustomers();
  const ports = useAllPorts();
  const { can } = useAuth();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const statuses = list.filters.status ? (list.filters.status.split(",") as OrderStatus[]) : [];
  const toggleStatus = (s: OrderStatus, on: boolean) => {
    const next = on ? [...statuses, s] : statuses.filter((x) => x !== s);
    list.setFilter("status", next.join(","));
  };
  const portOptions = (ports.data?.data ?? []).map((p) => ({ value: String(p.id), label: p.name }));
  const rows = query.data?.data;
  const pageVolume = rows?.reduce((s, o) => s + o.volumeM3, 0) ?? 0;
  const pageFreight = rows?.reduce((s, o) => s + o.freightUsd, 0) ?? 0;
  const columns = orderColumns();

  return (
    <>
      <PageHeader
        title="Cargo orders"
        description="Customer requests to move liquid cargo. Planners put open orders on voyages."
        actions={
          can("commercial", "planner") && (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon /> New order
            </Button>
          )
        }
      />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search reference, customer or product" activeCount={list.activeFilterCount} onClear={list.clear}>
            <span className="tw-inline-list">
              {ORDER_STATUSES.map((s) => (
                <FilterChip key={s} dot={statusVariant[s] as "info"} pressed={statuses.includes(s)} onPressedChange={(on) => toggleStatus(s, on)}>
                  {humanize(s)}
                </FilterChip>
              ))}
            </span>
            <FilterSelect label="Category" allLabel="All categories" value={list.filters.category} onChange={(v) => list.setFilter("category", v)} options={(ref?.categories ?? []).map((c) => ({ value: c.code, label: c.name }))} />
            <FilterSelect label="Customer" allLabel="All customers" value={list.filters.customerId} onChange={(v) => list.setFilter("customerId", v)} options={(customers.data?.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
            <FilterSelect label="Load port" allLabel="Any load port" value={list.filters.loadPortId} onChange={(v) => list.setFilter("loadPortId", v)} options={portOptions} />
            <FilterSelect label="Discharge port" allLabel="Any discharge port" value={list.filters.dischargePortId} onChange={(v) => list.setFilter("dischargePortId", v)} options={portOptions} />
            <FilterSelect label="Priority" allLabel="Any priority" value={list.filters.priority} onChange={(v) => list.setFilter("priority", v)} options={["high", "normal", "low"].map((p) => ({ value: p, label: humanize(p) }))} />
            <DateFilter label="Laycan from" value={list.filters.laycanFrom} onChange={(v) => list.setFilter("laycanFrom", v)} />
            <DateFilter label="to" value={list.filters.laycanTo} onChange={(v) => list.setFilter("laycanTo", v)} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(o) => o.id}
            loading={query.isFetching}
            onRowClick={(o) => navigate(`/orders/${o.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            emptyTitle="No cargo orders yet"
            footer={
              rows && rows.length > 0 ? (
                <TableRow>
                  <TableCell colSpan={3}>This page</TableCell>
                  <TableCell align="numeric">{formatVolume(pageVolume)}</TableCell>
                  <TableCell />
                  <TableCell align="numeric">{formatUsd(pageFreight)}</TableCell>
                  <TableCell colSpan={columns.length - 6} />
                </TableRow>
              ) : undefined
            }
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "orders" }}
          />
        </ListCard>
      </Page>
      {creating && <OrderFormDialog onClose={() => setCreating(false)} onSaved={(o) => navigate(`/orders/${o.id}`)} />}
    </>
  );
}
