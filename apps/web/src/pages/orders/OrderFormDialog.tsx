import { useState } from "react";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Textarea,
  toast,
} from "@coditas-ai/sunset-ui";
import { useAllCustomers } from "@/api/customers";
import { useCreateOrder, useUpdateOrder } from "@/api/orders";
import { useAllPorts } from "@/api/ports";
import { useAllProducts } from "@/api/products";
import type { CargoOrder, OrderPriority } from "@/api/types";
import { Picker } from "@/components/Picker";
import { formatUsd, humanize } from "@/lib/format";
import { ORDER_PRIORITIES } from "@/lib/labels";

interface FormState {
  customerId: string;
  productId: string;
  volumeM3: string;
  freightRateUsdPerM3: string;
  loadPortId: string;
  dischargePortId: string;
  laycanStart: string;
  laycanEnd: string;
  priority: OrderPriority;
  notes: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

/** Checks an order form. Returns a message per invalid field. */
export function validateOrder(f: FormState): Errors {
  const e: Errors = {};
  if (!f.customerId) e.customerId = "Pick a customer.";
  if (!f.productId) e.productId = "Pick a product.";
  const vol = Number(f.volumeM3);
  if (!Number.isInteger(vol) || vol <= 0) e.volumeM3 = "Enter a whole number of cubic metres above zero.";
  else if (vol > 50000) e.volumeM3 = "That is more than any ship carries. The limit is 50,000 m³.";
  const rate = Number(f.freightRateUsdPerM3);
  if (!(rate > 0)) e.freightRateUsdPerM3 = "Enter a rate above zero.";
  if (!f.loadPortId) e.loadPortId = "Pick the load port.";
  if (!f.dischargePortId) e.dischargePortId = "Pick the discharge port.";
  else if (f.dischargePortId === f.loadPortId) e.dischargePortId = "The discharge port must differ from the load port.";
  if (!f.laycanStart) e.laycanStart = "Pick the first day.";
  if (!f.laycanEnd) e.laycanEnd = "Pick the last day.";
  else if (f.laycanStart && f.laycanEnd < f.laycanStart) e.laycanEnd = "The last day can't be before the first.";
  return e;
}

function fromOrder(o?: CargoOrder): FormState {
  return {
    customerId: o ? String(o.customerId) : "",
    productId: o ? String(o.productId) : "",
    volumeM3: o ? String(o.volumeM3) : "",
    freightRateUsdPerM3: o ? String(o.freightRateUsdPerM3) : "",
    loadPortId: o ? String(o.loadPortId) : "",
    dischargePortId: o ? String(o.dischargePortId) : "",
    laycanStart: o?.laycanStart ?? "",
    laycanEnd: o?.laycanEnd ?? "",
    priority: o?.priority ?? "normal",
    notes: o?.notes ?? "",
  };
}

/** Create a cargo order, or edit an open one when `order` is given. */
export function OrderFormDialog({ order, onClose, onSaved }: { order?: CargoOrder; onClose: () => void; onSaved?: (o: CargoOrder) => void }) {
  const customers = useAllCustomers();
  const products = useAllProducts();
  const ports = useAllPorts();
  const create = useCreateOrder();
  const update = useUpdateOrder(order?.id ?? 0);
  const mutation = order ? update : create;
  const [form, setForm] = useState<FormState>(() => fromOrder(order));
  const [touched, setTouched] = useState(false);
  const errors = validateOrder(form);
  const err = (k: keyof FormState) => (touched ? errors[k] : undefined);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const customerOptions = (customers.data?.data ?? []).filter((c) => c.active || String(c.id) === form.customerId).map((c) => ({ value: String(c.id), label: c.name }));
  const productOptions = (products.data?.data ?? []).map((p) => ({ value: String(p.id), label: p.name }));
  const portOptions = (ports.data?.data ?? []).map((p) => ({ value: String(p.id), label: `${p.name}, ${p.country}` }));
  const freight = Number(form.volumeM3) * Number(form.freightRateUsdPerM3);

  async function save() {
    setTouched(true);
    if (Object.keys(errors).length) return;
    const body = {
      customerId: Number(form.customerId),
      productId: Number(form.productId),
      volumeM3: Number(form.volumeM3),
      freightRateUsdPerM3: Number(form.freightRateUsdPerM3),
      loadPortId: Number(form.loadPortId),
      dischargePortId: Number(form.dischargePortId),
      laycanStart: form.laycanStart,
      laycanEnd: form.laycanEnd,
      priority: form.priority,
      notes: form.notes.trim() || null,
    };
    try {
      const saved = await mutation.mutateAsync(body);
      toast.success(order ? `${saved.reference} saved` : `${saved.reference} created`);
      onSaved?.(saved);
      onClose();
    } catch {
      /* shown below */
    }
  }

  const field = (key: keyof FormState, label: string, control: React.ReactNode, opts: { span2?: boolean; hint?: string } = {}) => (
    <div className={opts.span2 ? "tw-span-2" : undefined}>
      <Field data-invalid={err(key) ? true : undefined}>
        <FieldLabel htmlFor={`o-${key}`}>{label}</FieldLabel>
        {control}
        {opts.hint && !err(key) && <FieldDescription>{opts.hint}</FieldDescription>}
        {err(key) && <FieldError errors={[{ message: err(key)! }]} />}
      </Field>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} confirmDiscard>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{order ? `Edit ${order.reference}` : "New cargo order"}</DialogTitle>
          <DialogDescription>{order ? "Only open orders can be changed." : "The order starts as open, ready for a planner to put on a voyage."}</DialogDescription>
        </DialogHeader>
        <div className="tw-form-grid">
          {field("customerId", "Customer", <Picker id="o-customerId" label="Customer" options={customerOptions} value={form.customerId} onChange={(v) => set("customerId", v)} placeholder="Search customers" invalid={!!err("customerId")} />, { span2: true })}
          {field("productId", "Product", <Picker id="o-productId" label="Product" options={productOptions} value={form.productId} onChange={(v) => set("productId", v)} placeholder="Search products" invalid={!!err("productId")} />, { span2: true })}
          {field("volumeM3", "Volume (m³)", <Input id="o-volumeM3" type="number" min={1} value={form.volumeM3} onChange={(e) => set("volumeM3", e.target.value)} aria-invalid={!!err("volumeM3") || undefined} />)}
          {field(
            "freightRateUsdPerM3",
            "Freight rate (USD per m³)",
            <Input id="o-freightRateUsdPerM3" type="number" step="0.01" min={0} value={form.freightRateUsdPerM3} onChange={(e) => set("freightRateUsdPerM3", e.target.value)} aria-invalid={!!err("freightRateUsdPerM3") || undefined} />,
            { hint: freight > 0 ? `Freight: ${formatUsd(freight)}` : undefined },
          )}
          {field("loadPortId", "Load port", <Picker id="o-loadPortId" label="Load port" options={portOptions} value={form.loadPortId} onChange={(v) => set("loadPortId", v)} placeholder="Search ports" invalid={!!err("loadPortId")} />)}
          {field("dischargePortId", "Discharge port", <Picker id="o-dischargePortId" label="Discharge port" options={portOptions} value={form.dischargePortId} onChange={(v) => set("dischargePortId", v)} placeholder="Search ports" invalid={!!err("dischargePortId")} />)}
          {field("laycanStart", "Laycan from", <Input id="o-laycanStart" type="date" value={form.laycanStart} onChange={(e) => set("laycanStart", e.target.value)} aria-invalid={!!err("laycanStart") || undefined} />)}
          {field("laycanEnd", "Laycan to", <Input id="o-laycanEnd" type="date" value={form.laycanEnd} onChange={(e) => set("laycanEnd", e.target.value)} aria-invalid={!!err("laycanEnd") || undefined} />)}
          {field(
            "priority",
            "Priority",
            <NativeSelect id="o-priority" value={form.priority} onChange={(e) => set("priority", e.target.value as OrderPriority)}>
              {ORDER_PRIORITIES.map((p) => (
                <NativeSelectOption key={p} value={p}>
                  {humanize(p)}
                </NativeSelectOption>
              ))}
            </NativeSelect>,
          )}
          {field("notes", "Notes", <Textarea id="o-notes" value={form.notes} onChange={(e) => set("notes", e.target.value)} />, { span2: true })}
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
            {order ? "Save order" : "Create order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
