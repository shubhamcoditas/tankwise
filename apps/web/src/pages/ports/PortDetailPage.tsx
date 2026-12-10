import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldGroup,
  FieldLabel,
  Grid,
  GridItem,
  Input,
  Page,
  PageHeader,
  Section,
  StatCard,
  StatCardRow,
  Switch,
  Textarea,
  toast,
  Alert,
  AlertDescription,
} from "@coditas-ai/sunset-ui";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { usePort, useUpdatePort } from "@/api/ports";
import type { PortDetail, Terminal, UpcomingPortCall } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { formatDateTime, formatNumber, relativeDays } from "@/lib/format";
import { purposeLabel } from "@/lib/labels";

const terminalColumns: Column<Terminal>[] = [
  { key: "name", header: "Terminal", render: (t) => <strong>{t.name}</strong> },
  { key: "operator", header: "Operator", render: (t) => t.operator },
  { key: "berths", header: "Berths", align: "numeric", render: (t) => t.berths },
  { key: "loa", header: "Max length", align: "numeric", render: (t) => `${t.maxLoaM} m` },
  {
    key: "cats",
    header: "Cargo handled",
    wrap: true,
    render: (t) => (
      <span className="tw-inline-list">
        {t.categoriesHandled.map((c) => (
          <CategoryChip key={c} code={c} />
        ))}
      </span>
    ),
  },
];

const callColumns: Column<UpcomingPortCall>[] = [
  { key: "vessel", header: "Vessel", render: (c) => <strong>{c.vesselName}</strong> },
  { key: "voyage", header: "Voyage", render: (c) => c.voyageNumber },
  { key: "purpose", header: "Purpose", render: (c) => purposeLabel[c.purpose] },
  { key: "eta", header: "ETA", align: "right", render: (c) => <>{formatDateTime(c.eta)}<div className="tw-muted tw-small">{relativeDays(c.eta)}</div></> },
];

export function PortDetailPage() {
  const id = Number(useParams().id);
  const query = usePort(id);
  const { can } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  return (
    <QueryState query={query} loadingTitle="Loading port">
      {(p) => (
        <>
          <PageHeader
            back={{ href: "/ports", label: "Back to ports" }}
            eyebrow={p.unlocode}
            title={p.name}
            description={`${p.country} · ${p.region}`}
            meta={`Time zone ${p.timezone} · ${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`}
            actions={
              can("operations") && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <PencilSimpleIcon weight="duotone" /> Edit port
                </Button>
              )
            }
          >
            <StatCardRow wrap>
              <StatCard value={formatNumber(p.terminals.length)} label="Terminals" description={`${p.terminals.reduce((s, t) => s + t.berths, 0)} berths in all`} />
              <StatCard value={formatNumber(p.stats.loadingOrders)} label="Orders loading here" description="Open and planned" />
              <StatCard value={formatNumber(p.stats.dischargingOrders)} label="Orders discharging here" description="Open and planned" />
              <StatCard value={formatNumber(p.stats.callsLast12Months)} label="Calls in 12 months" description="By our fleet" />
            </StatCardRow>
          </PageHeader>
          <Page>
            <Section>
              <Grid>
                <GridItem span={12} spanLg={4}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Port details</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DescriptionList>
                        <DescriptionItem label="UN/LOCODE">{p.unlocode}</DescriptionItem>
                        <DescriptionItem label="Country">{p.country}</DescriptionItem>
                        <DescriptionItem label="Region">{p.region}</DescriptionItem>
                        <DescriptionItem label="Max draft">{p.maxDraftM} m</DescriptionItem>
                        <DescriptionItem label="Tank cleaning">{p.hasCleaningFacility ? "Available" : "Not available"}</DescriptionItem>
                        <DescriptionItem label="Notes">{p.notes || "—"}</DescriptionItem>
                      </DescriptionList>
                    </CardContent>
                  </Card>
                </GridItem>
                <GridItem span={12} spanLg={8}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Upcoming port calls</CardTitle>
                      <CardDescription>Our ships due in</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <DataTable columns={callColumns} rows={p.upcomingPortCalls} rowKey={(c) => c.id} density="compact" onRowClick={(c) => navigate(`/voyages/${c.voyageId}`)} emptyTitle="No ships due" />
                    </CardContent>
                  </Card>
                </GridItem>
              </Grid>
            </Section>
            <Section title="Terminals">
              <Card>
                <CardContent collapse={false}>
                  <DataTable columns={terminalColumns} rows={p.terminals} rowKey={(t) => t.id} emptyTitle="No terminals recorded" />
                </CardContent>
              </Card>
            </Section>
            {editing && <EditPortDialog port={p} onClose={() => setEditing(false)} />}
          </Page>
        </>
      )}
    </QueryState>
  );
}

function EditPortDialog({ port, onClose }: { port: PortDetail; onClose: () => void }) {
  const update = useUpdatePort(port.id);
  const [draft, setDraft] = useState(String(port.maxDraftM));
  const [cleaning, setCleaning] = useState(port.hasCleaningFacility);
  const [notes, setNotes] = useState(port.notes ?? "");
  const draftNum = Number(draft);
  const valid = draft !== "" && draftNum > 0 && draftNum < 40;

  async function save() {
    try {
      await update.mutateAsync({ maxDraftM: draftNum, hasCleaningFacility: cleaning, notes: notes.trim() || null });
      toast.success(`${port.name} saved`);
      onClose();
    } catch {
      /* the error shows in the dialog */
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {port.name}</DialogTitle>
          <DialogDescription>Changes apply to all future voyages.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field data-invalid={!valid || undefined}>
            <FieldLabel htmlFor="port-draft">Max draft (m)</FieldLabel>
            <Input id="port-draft" type="number" step="0.1" value={draft} onChange={(e) => setDraft(e.target.value)} aria-invalid={!valid || undefined} />
          </Field>
          <Field orientation="horizontal">
            <Switch id="port-cleaning" checked={cleaning} onCheckedChange={setCleaning} />
            <FieldLabel htmlFor="port-cleaning">Has a tank cleaning facility</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="port-notes">Notes</FieldLabel>
            <Textarea id="port-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </FieldGroup>
        {update.error && (
          <Alert variant="destructive">
            <AlertDescription>{update.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!valid} loading={update.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
