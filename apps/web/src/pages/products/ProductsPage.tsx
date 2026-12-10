import { useNavigate } from "react-router";
import { Badge, Page, PageHeader } from "@coditas-ai/sunset-ui";
import { useReference } from "@/api/dashboard";
import { useProducts } from "@/api/products";
import type { Product } from "@/api/types";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { FilterSelect, ListFilters } from "@/components/Filters";
import { ListCard } from "@/components/ListCard";
import { useListState } from "@/lib/useListState";

const yesNo = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

export function ProductsPage() {
  const list = useListState(["category", "needsHeating", "heatSensitive", "coating"] as const, { sort: "name" });
  const query = useProducts(list.query);
  const { data: ref } = useReference();
  const navigate = useNavigate();
  const coatingName = (code: string) => ref?.coatings.find((c) => c.code === code)?.name ?? code;

  const columns: Column<Product>[] = [
    { key: "name", header: "Product", sortKey: "name", minWidth: 200, render: (p) => <strong>{p.name}</strong> },
    { key: "category", header: "Category", sortKey: "categoryCode", render: (p) => <CategoryChip code={p.categoryCode} /> },
    { key: "un", header: "UN number", render: (p) => (p.unNumber ? <span className="tw-mono">UN {p.unNumber}</span> : <span className="tw-muted">—</span>) },
    { key: "imo", header: "Ship type", align: "center", render: (p) => (p.imoShipType ? `Type ${p.imoShipType}` : "—") },
    { key: "marpol", header: "MARPOL", align: "center", render: (p) => p.marpolCategory ?? "—" },
    { key: "sg", header: "Density", sortKey: "specificGravity", align: "numeric", render: (p) => p.specificGravity.toFixed(3) },
    {
      key: "flags",
      header: "Handling",
      render: (p) => (
        <span className="tw-inline-list">
          {p.needsHeating && <Badge variant="orange">Needs heating</Badge>}
          {p.heatSensitive && <Badge variant="destructive">Heat sensitive</Badge>}
          {!p.needsHeating && !p.heatSensitive && <span className="tw-muted">Standard</span>}
        </span>
      ),
    },
    { key: "coatings", header: "Accepted coatings", wrap: true, render: (p) => <span className="tw-small">{p.allowedCoatings.map(coatingName).join(", ")}</span> },
  ];

  return (
    <>
      <PageHeader title="Products" description="Every liquid we carry, with its handling needs and the tank coatings it accepts." />
      <Page>
        <ListCard>
          <ListFilters search={list.q} onSearch={list.setQ} searchPlaceholder="Search product or UN number" activeCount={list.activeFilterCount} onClear={list.clear}>
            <FilterSelect label="Category" allLabel="All categories" value={list.filters.category} onChange={(v) => list.setFilter("category", v)} options={(ref?.categories ?? []).map((c) => ({ value: c.code, label: c.name }))} />
            <FilterSelect label="Needs heating" allLabel="Heating: any" value={list.filters.needsHeating} onChange={(v) => list.setFilter("needsHeating", v)} options={yesNo.map((o) => ({ ...o, label: `Needs heating: ${o.label}` }))} />
            <FilterSelect label="Heat sensitive" allLabel="Heat sensitive: any" value={list.filters.heatSensitive} onChange={(v) => list.setFilter("heatSensitive", v)} options={yesNo.map((o) => ({ ...o, label: `Heat sensitive: ${o.label}` }))} />
            <FilterSelect label="Coating" allLabel="Any coating" value={list.filters.coating} onChange={(v) => list.setFilter("coating", v)} options={(ref?.coatings ?? []).map((c) => ({ value: c.code, label: `Accepts ${c.name}` }))} />
          </ListFilters>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(p) => p.id}
            loading={query.isFetching}
            onRowClick={(p) => navigate(`/products/${p.id}`)}
            sort={list.sort}
            order={list.order}
            onSortChange={list.setSort}
            filtered={list.activeFilterCount > 0}
            paging={{ page: list.page, pageSize: list.pageSize, total: query.data?.total ?? 0, onPageChange: list.setPage, onPageSizeChange: list.setPageSize, label: "products" }}
          />
        </ListCard>
      </Page>
    </>
  );
}
