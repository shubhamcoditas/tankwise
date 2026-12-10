import type { ReactNode } from "react";
import {
  DataTablePager,
  Skeleton,
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@coditas-ai/sunset-ui";
import { EmptyState } from "./QueryState";

export interface Column<T> {
  /** Unique key for the column. */
  key: string;
  header: ReactNode;
  /** The API field to sort by. Leave out for a column that can't be sorted. */
  sortKey?: string;
  align?: "left" | "right" | "center" | "numeric";
  width?: number | string;
  minWidth?: number | string;
  /** Let long text wrap onto several lines. */
  wrap?: boolean;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  /** Current sort, for sortable headers. */
  sort?: string;
  order?: "asc" | "desc";
  onSortChange?: (field: string, dir: "asc" | "desc" | "none") => void;
  /** Server paging. Leave out to show every row with no pager. */
  paging?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange?: (size: number) => void;
    label?: string;
  };
  emptyTitle?: string;
  emptyDescription?: string;
  /** True when filters are set, so the empty state says "no results" rather than "no data". */
  filtered?: boolean;
  footer?: ReactNode;
  density?: "compact" | "default" | "comfortable";
  rowHighlight?: (row: T) => "destructive" | "info" | "success" | "warning" | undefined;
}

/** A Sunset table with sortable headers, loading rows, an empty state and a server-side pager. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  onRowClick,
  sort,
  order,
  onSortChange,
  paging,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  filtered,
  footer,
  density = "default",
  rowHighlight,
}: DataTableProps<T>) {
  const showSkeleton = loading && !rows;
  return (
    <div className="tw-table">
      <Table density={density} mutedHeader>
        <TableHeader>
          <TableRow>
            {columns.map((col) =>
              col.sortKey && onSortChange ? (
                <SortableTableHead
                  key={col.key}
                  align={col.align}
                  width={col.width}
                  minWidth={col.minWidth}
                  sort={sort === col.sortKey ? (order ?? "asc") : "none"}
                  onSortChange={(dir) => onSortChange(col.sortKey!, dir)}
                >
                  {col.header}
                </SortableTableHead>
              ) : (
                <TableHead key={col.key} align={col.align} width={col.width} minWidth={col.minWidth}>
                  {col.header}
                </TableHead>
              ),
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {showSkeleton &&
            Array.from({ length: 8 }, (_, i) => (
              <TableRow key={`s${i}`}>
                {columns.map((col) => (
                  <TableCell key={col.key}>
                    <Skeleton />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {rows?.map((row) => (
            <TableRow
              key={rowKey(row)}
              clickable={!!onRowClick}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              highlight={rowHighlight?.(row)}
            >
              {columns.map((col) => (
                <TableCell key={col.key} align={col.align} wrap={col.wrap}>
                  {col.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        {footer && <TableFooter>{footer}</TableFooter>}
      </Table>
      {rows && rows.length === 0 && !loading && <EmptyState title={filtered ? "No matches" : emptyTitle} description={filtered ? "Try other filters." : emptyDescription} filtered={filtered} />}
      {paging && paging.total > 0 && (
        <DataTablePager
          page={paging.page}
          pageSize={paging.pageSize}
          total={paging.total}
          label={paging.label}
          pageNumbers
          inset
          pageSizeOptions={[10, 25, 50, 100]}
          onPageChange={paging.onPageChange}
          onPageSizeChange={paging.onPageSizeChange}
        />
      )}
    </div>
  );
}
