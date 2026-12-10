import { useState } from "react";
import { useNavigate } from "react-router";
import { Badge, Button, Page, PageHeader } from "@coditas-ai/sunset-ui";
import { PlusIcon } from "@phosphor-icons/react";
import { useCustomers } from "@/api/customers";
import { useReference } from "@/api/dashboard";
import type { CustomerRow } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { formatNumber, formatUsd, formatUsdCompact } from "@/lib/format";
import { useListState } from "@/lib/useListState";
import { CustomerFormDialog } from "./CustomerFormDialog";

const columns: Column<CustomerRow>[] = [
  {
    key: "name",
    header: "Customer",
    sortKey: "name",
    minWidth: 200,
    render: (c) => (
      <>
        <strong>{c.name}</strong>
        <div className="tw-muted tw-small">{c.contactName}</div>
      </>
    ),
  },
  { key: "segment", header: "Segment", sortKey: "segment", render: (c) => c.segment },
  { key: "country", header: "Country", sortKey: "country", render: (c) => c.country },
  { key: "orders", header: "Orders", align: "numeric", render: (c) => formatNumber(c.orderCount) },
  { key: "open", header: "Open", align: "numeric", render: (c) => formatNumber(c.openOrders) },
  { key: "freight", header: "Freight, 12 months", align: "numeric", render: (c) => formatUsdCompact(c.freightLast12MonthsUsd) },
  { key: "credit", header: "Credit limit", sortKey: "creditLimitUsd", align: "numeric", render: (c) => formatUsd(c.creditLimitUsd) },
  { key: "terms", header: "Terms", align: "numeric", render: (c) => `${c.paymentTermsDays} days` },
  { key: "active", header: "Status", render: (c) => (c.active ? <Badge variant="success" dot>Active</Badge> : <Badge variant="secondary">Inactive</Badge>) },
];

export function CustomersPage() {
  const list = useListState(["segment", "active"] as const, { sort: "name" });
  const query = useCustomers(list.query);
  const { data: ref } = useReference();
  const { can } = useAuth();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Customers"
        description="Companies that ship cargo with us, with their terms and what they have booked."
        actions={
          can("commercial") && (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon /> New customer
            </Button>
          )
        }
      />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search customer or contact" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Segment" allLabel="All segments" value={list.filters.segment} onChange={(v) => list.setFilter("segment", v)} options={(ref?.segments ?? []).map((s) => ({ value: s, label: s }))} />
            <FilterSelect
              label="Status"
              allLabel="Active and inactive"
              value={list.filters.active}
              onChange={(v) => list.setFilter("active", v)}
              options={[
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ]}
            />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(c) => c.id}
            loading={query.isFetching}
            onRowClick={(c) => navigate(`/customers/${c.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "customers" }}
          />
        </ListCard>
      </Page>
      {creating && <CustomerFormDialog onClose={() => setCreating(false)} onSaved={(c) => navigate(`/customers/${c.id}`)} />}
    </>
  );
}
