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
  FieldError,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Textarea,
  toast,
} from "@coditas-ai/sunset-ui";
import { useVessels } from "@/api/vessels";
import { useCreateVoyage } from "@/api/voyages";
import type { Voyage } from "@/api/types";

/** Plans a new voyage for a vessel. The API gives it the next voyage number. */
export function VoyageFormDialog({ onClose, onSaved, vesselId }: { onClose: () => void; onSaved?: (v: Voyage) => void; vesselId?: string }) {
  const vessels = useVessels({ pageSize: 200, sort: "name", status: "active" });
  const create = useCreateVoyage();
  const [form, setForm] = useState({ vesselId: vesselId ?? "", startDate: "", endDate: "", notes: "" });
  const [touched, setTouched] = useState(false);
  const errors: Record<string, string> = {};
  if (!form.vesselId) errors.vesselId = "Pick a vessel.";
  if (!form.startDate) errors.startDate = "Pick a start date.";
  if (!form.endDate) errors.endDate = "Pick an end date.";
  else if (form.startDate && form.endDate < form.startDate) errors.endDate = "The end can't be before the start.";
  const err = (k: string) => (touched ? errors[k] : undefined);

  async function save() {
    setTouched(true);
    if (Object.keys(errors).length) return;
    try {
      const v = await create.mutateAsync({ vesselId: form.vesselId, startDate: form.startDate, endDate: form.endDate, notes: form.notes.trim() || undefined });
      toast.success(`Voyage ${v.voyageNumber} planned`);
      onSaved?.(v);
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Plan a voyage</DialogTitle>
          <DialogDescription>Add port calls and cargo once the voyage exists.</DialogDescription>
        </DialogHeader>
        <div className="tw-form">
          <Field data-invalid={err("vesselId") ? true : undefined}>
            <FieldLabel htmlFor="v-vessel">Vessel</FieldLabel>
            <NativeSelect id="v-vessel" value={form.vesselId} onChange={(e) => setForm({ ...form, vesselId: e.target.value })}>
              <NativeSelectOption value="">Pick a vessel</NativeSelectOption>
              {(vessels.data?.data ?? []).map((v) => (
                <NativeSelectOption key={v.id} value={v.id}>
                  {v.name} ({v.id})
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {err("vesselId") && <FieldError errors={[{ message: err("vesselId")! }]} />}
          </Field>
          <div className="tw-form-grid">
            <Field data-invalid={err("startDate") ? true : undefined}>
              <FieldLabel htmlFor="v-start">Start</FieldLabel>
              <Input id="v-start" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              {err("startDate") && <FieldError errors={[{ message: err("startDate")! }]} />}
            </Field>
            <Field data-invalid={err("endDate") ? true : undefined}>
              <FieldLabel htmlFor="v-end">End</FieldLabel>
              <Input id="v-end" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              {err("endDate") && <FieldError errors={[{ message: err("endDate")! }]} />}
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="v-notes">Notes</FieldLabel>
            <Textarea id="v-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </div>
        {create.error && (
          <Alert variant="destructive">
            <AlertDescription>{create.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={create.isPending}>
            Plan voyage
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
