import { useMemo } from "react";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@coditas-ai/sunset-ui";

export interface PickerOption {
  value: string;
  label: string;
}

/** A searchable single-choice field. `value` is the chosen option's value, or "" for none. */
export function Picker({
  id,
  options,
  value,
  onChange,
  placeholder,
  invalid,
  label,
}: {
  id?: string;
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  label: string;
}) {
  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);
  return (
    <Combobox
      items={options}
      value={selected}
      onValueChange={(o: PickerOption | null) => onChange(o?.value ?? "")}
      isItemEqualToValue={(a: PickerOption, b: PickerOption) => a.value === b.value}
    >
      <ComboboxInput id={id} placeholder={placeholder} aria-label={label} aria-invalid={invalid || undefined} fullWidth />
      <ComboboxContent>
        <ComboboxList>
          {(item: PickerOption) => (
            <ComboboxItem key={item.value} value={item}>
              {item.label}
            </ComboboxItem>
          )}
        </ComboboxList>
        <ComboboxEmpty>No match.</ComboboxEmpty>
      </ComboboxContent>
    </Combobox>
  );
}
