import { useState } from "react";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
  toast,
} from "@coditas-ai/sunset-ui";
import { useCreateCustomer, useUpdateCustomer } from "@/api/customers";
import { useReference } from "@/api/dashboard";
import type { Customer, CustomerInput } from "@/api/types";

const EMPTY: CustomerInput = {
  name: "",
  country: "",
  segment: "",
  contactName: "",
  contactEmail: "",
  phone: "",
  paymentTermsDays: 30,
  creditLimitUsd: 250000,
  active: true,
};

/** Returns a message per invalid field. Empty when the form is valid. */
export function validateCustomer(c: CustomerInput): Partial<Record<keyof CustomerInput, string>> {
  const errors: Partial<Record<keyof CustomerInput, string>> = {};
  if (!c.name.trim()) errors.name = "Enter the company name.";
  if (!c.country.trim()) errors.country = "Enter the country.";
  if (!c.segment) errors.segment = "Pick a segment.";
  if (!c.contactName.trim()) errors.contactName = "Enter a contact name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contactEmail)) errors.contactEmail = "Enter a full email address.";
  if (!c.phone.trim()) errors.phone = "Enter a phone number.";
  if (!(c.paymentTermsDays >= 0 && c.paymentTermsDays <= 180)) errors.paymentTermsDays = "Between 0 and 180 days.";
  if (!(c.creditLimitUsd >= 0)) errors.creditLimitUsd = "Zero or more.";
  return errors;
}

/** Create a customer, or edit one when `customer` is given. */
export function CustomerFormDialog({ customer, onClose, onSaved }: { customer?: Customer; onClose: () => void; onSaved?: (c: Customer) => void }) {
  const { data: ref } = useReference();
  const create = useCreateCustomer();
  const update = useUpdateCustomer(customer?.id ?? 0);
  const mutation = customer ? update : create;
  const [form, setForm] = useState<CustomerInput>(customer ? { ...customer } : EMPTY);
  const [touched, setTouched] = useState(false);
  const errors = validateCustomer(form);
  const show = (k: keyof CustomerInput) => (touched ? errors[k] : undefined);
  const set = <K extends keyof CustomerInput>(key: K, value: CustomerInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    setTouched(true);
    if (Object.keys(errors).length) return;
    try {
      const saved = await mutation.mutateAsync(form);
      toast.success(customer ? "Customer saved" : `${saved.name} added`);
      onSaved?.(saved);
      onClose();
    } catch {
      /* shown below */
    }
  }

  const field = (key: keyof CustomerInput, label: string, input: React.ReactNode, span2 = false) => (
    <div className={span2 ? "tw-span-2" : undefined}>
      <Field data-invalid={show(key) ? true : undefined}>
        <FieldLabel htmlFor={`c-${key}`}>{label}</FieldLabel>
        {input}
        {show(key) && <FieldError errors={[{ message: show(key)! }]} />}
      </Field>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} confirmDiscard>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{customer ? `Edit ${customer.name}` : "New customer"}</DialogTitle>
        </DialogHeader>
        <div className="tw-form-grid">
          {field("name", "Company name", <Input id="c-name" value={form.name} onChange={(e) => set("name", e.target.value)} />, true)}
          {field("country", "Country", <Input id="c-country" value={form.country} onChange={(e) => set("country", e.target.value)} />)}
          {field(
            "segment",
            "Segment",
            <NativeSelect id="c-segment" value={form.segment} onChange={(e) => set("segment", e.target.value)}>
              <NativeSelectOption value="">Pick a segment</NativeSelectOption>
              {(ref?.segments ?? []).map((s) => (
                <NativeSelectOption key={s} value={s}>
                  {s}
                </NativeSelectOption>
              ))}
            </NativeSelect>,
          )}
          {field("contactName", "Contact name", <Input id="c-contactName" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />)}
          {field("contactEmail", "Contact email", <Input id="c-contactEmail" type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />)}
          {field("phone", "Phone", <Input id="c-phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />)}
          {field("paymentTermsDays", "Payment terms (days)", <Input id="c-paymentTermsDays" type="number" value={form.paymentTermsDays} onChange={(e) => set("paymentTermsDays", Number(e.target.value))} />)}
          {field("creditLimitUsd", "Credit limit (USD)", <Input id="c-creditLimitUsd" type="number" value={form.creditLimitUsd} onChange={(e) => set("creditLimitUsd", Number(e.target.value))} />)}
          <div>
            <Field orientation="horizontal">
              <Switch id="c-active" checked={form.active} onCheckedChange={(v) => set("active", v)} />
              <FieldLabel htmlFor="c-active">Active customer</FieldLabel>
            </Field>
          </div>
        </div>
        {mutation.error && (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={mutation.isPending}>
            {customer ? "Save" : "Add customer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
