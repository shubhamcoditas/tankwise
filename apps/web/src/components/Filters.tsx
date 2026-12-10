import { useEffect, useState, type ReactNode } from "react";
import { DataTableFilterBar, DataTableToolbar, Input, NativeSelect, NativeSelectOption } from "@coditas-ai/sunset-ui";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useDebounced } from "@/lib/useDebounced";

/** A search box that waits until typing stops before it updates the list. */
export function SearchInput({ value, onChange, placeholder = "Search" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState(value);
  const debounced = useDebounced(text, 300);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <div className="tw-search">
      <Input type="search" icon={<MagnifyingGlassIcon />} aria-label={placeholder} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
}

/** A filter dropdown with an "All" choice that clears it. */
export function FilterSelect({ label, value, onChange, options, allLabel }: { label: string; value: string; onChange: (v: string) => void; options: Option[]; allLabel?: string }) {
  return (
    <NativeSelect aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <NativeSelectOption value="">{allLabel ?? `All ${label.toLowerCase()}`}</NativeSelectOption>
      {options.map((o) => (
        <NativeSelectOption key={o.value} value={o.value}>
          {o.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

/** A date filter. Value is "YYYY-MM-DD" or "". */
export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="tw-date-filter">
      <span className="tw-muted tw-small">{label}</span>
      <Input type="date" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** The search toolbar and filter row that sit above a list. */
export function ListFilters({
  search,
  onSearch,
  searchPlaceholder,
  actions,
  activeCount,
  onClear,
  children,
}: {
  search?: string;
  onSearch?: (v: string) => void;
  searchPlaceholder?: string;
  actions?: ReactNode;
  activeCount: number;
  onClear: () => void;
  children?: ReactNode;
}) {
  return (
    <>
      <DataTableToolbar actions={actions}>
        {onSearch && <SearchInput value={search ?? ""} onChange={onSearch} placeholder={searchPlaceholder} />}
      </DataTableToolbar>
      {children && (
        <DataTableFilterBar activeCount={activeCount} onClear={onClear}>
          {children}
        </DataTableFilterBar>
      )}
    </>
  );
}
