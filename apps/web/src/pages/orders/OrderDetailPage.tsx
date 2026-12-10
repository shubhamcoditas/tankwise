import { useState } from "react";
import { useParams } from "react-router";
import {
  Alert,
  AlertDescription,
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
  FieldLabel,
  Grid,
  GridItem,
  Link,
  Page,
  PageHeader,
  Section,
  StatCard,
  StatCardRow,
  Textarea,
  Timeline,
  TimelineItem,
  toast,
} from "@coditas-ai/sunset-ui";
import { PencilSimpleIcon, XCircleIcon } from "@phosphor-icons/react";
import { useCancelOrder, useOrder } from "@/api/orders";
import type { ManifestLine, OrderDetail } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { CategoryChip, CoatingName } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { PriorityBadge, StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatDateRange, formatDateTime, formatRate, formatUsd, formatVolume } from "@/lib/format";
import { OrderFormDialog } from "./OrderFormDialog";

const lineColumns: Column<ManifestLine>[] = [
  { key: "bl", header: "Bill of lading", render: (l) => <span className="tw-mono">{l.billOfLading}</span> },
  { key: "manifest", header: "Manifest", render: (l) => l.manifestReference ?? "—" },
  { key: "tank", header: "Tank", render: (l) => l.tankCode },
  { key: "volume", header: "Volume", align: "numeric", render: (l) => formatVolume(l.volumeM3) },
];

export function OrderDetailPage() {
  const id = Number(useParams().id);
  const query = useOrder(id);
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  return (
    <QueryState query={query} loadingTitle="Loading order">
      {(o) => {
        const canEdit = can("commercial", "planner") && o.status === "open";
        const canCancel = can("commercial", "planner") && (o.status === "open" || o.status === "planned");
        return (
          <>
            <PageHeader
              back={{ href: "/orders", label: "Back to orders" }}
              eyebrow="Cargo order"
              title={o.reference}
              badge={
                <>
                  <StatusBadge status={o.status} />
                  {o.priority !== "normal" && <PriorityBadge priority={o.priority} />}
                </>
              }
              description={`${o.customer.name} · ${o.product.name}`}
              meta={`Created ${formatDateTime(o.createdAt)} · updated ${formatDateTime(o.updatedAt)}`}
              actions={
                <>
                  {canEdit && (
                    <Button variant="secondary" onClick={() => setEditing(true)}>
                      <PencilSimpleIcon weight="duotone" /> Edit
                    </Button>
                  )}
                  {canCancel && (
                    <Button variant="outline-destructive" onClick={() => setCancelling(true)}>
                      <XCircleIcon weight="duotone" /> Cancel order
                    </Button>
                  )}
                </>
              }
            >
              <StatCardRow wrap>
                <StatCard value={formatVolume(o.volumeM3)} label="Volume" description={o.product.name} />
                <StatCard value={formatRate(o.freightRateUsdPerM3)} label="Rate per m³" description="Fixed, includes the voyage" />
                <StatCard value={formatUsd(o.volumeM3 * o.freightRateUsdPerM3)} label="Freight" description="Volume times rate" />
                <StatCard value={formatDateRange(o.laycanStart, o.laycanEnd)} label="Laycan" description="Window to load" />
              </StatCardRow>
            </PageHeader>
            <Page>
              {o.status === "cancelled" && o.notes && (
                <Alert>
                  <AlertDescription>{o.notes}</AlertDescription>
                </Alert>
              )}
              <Section>
                <Grid>
                  <GridItem span={12} spanLg={6}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Order</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <DescriptionList>
                          <DescriptionItem label="Customer">
                            <Link href={`/customers/${o.customer.id}`}>{o.customer.name}</Link>
                          </DescriptionItem>
                          <DescriptionItem label="Load port">
                            <Link href={`/ports/${o.loadPort.id}`}>{o.loadPort.name}</Link>, {o.loadPort.country}
                          </DescriptionItem>
                          <DescriptionItem label="Discharge port">
                            <Link href={`/ports/${o.dischargePort.id}`}>{o.dischargePort.name}</Link>, {o.dischargePort.country}
                          </DescriptionItem>
                          <DescriptionItem label="Laycan">
                            {formatDate(o.laycanStart)} to {formatDate(o.laycanEnd)}
                          </DescriptionItem>
                          <DescriptionItem label="Voyage">{o.voyage ? <Link href={`/voyages/${o.voyage.id}`}>{o.voyage.voyageNumber}</Link> : "Not on a voyage yet"}</DescriptionItem>
                          <DescriptionItem label="Notes">{o.notes || "—"}</DescriptionItem>
                        </DescriptionList>
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={6}>
                    <ProductCard order={o} />
                  </GridItem>
                </Grid>
              </Section>
              <Section>
                <Grid>
                  <GridItem span={12} spanLg={7}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Loaded in tanks</CardTitle>
                        <CardDescription>Manifest lines for this order</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <DataTable columns={lineColumns} rows={o.manifestLines} rowKey={(l) => l.id} density="compact" emptyTitle="Not loaded yet" emptyDescription="Lines appear here once the cargo is on board." />
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={5}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Activity</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {o.activity.length === 0 ? (
                          <p className="tw-muted">No activity yet.</p>
                        ) : (
                          <Timeline variant="log">
                            {o.activity.map((a, i) => (
                              <TimelineItem key={a.id} actor={a.userName ?? "System"} title={a.summary} time={formatDateTime(a.createdAt)} current={i === 0} />
                            ))}
                          </Timeline>
                        )}
                      </CardContent>
                    </Card>
                  </GridItem>
                </Grid>
              </Section>
            </Page>
            {editing && <OrderFormDialog order={o} onClose={() => setEditing(false)} />}
            {cancelling && <CancelDialog order={o} onClose={() => setCancelling(false)} />}
          </>
        );
      }}
    </QueryState>
  );
}

function ProductCard({ order: o }: { order: OrderDetail }) {
  const p = o.product;
  return (
    <Card>
      <CardHeader>
        <CardTitle href={`/products/${p.id}`}>{p.name}</CardTitle>
        <CardDescription>How this cargo must be carried</CardDescription>
      </CardHeader>
      <CardContent>
        <DescriptionList>
          <DescriptionItem label="Category">
            <CategoryChip code={p.categoryCode} />
          </DescriptionItem>
          <DescriptionItem label="UN number">{p.unNumber ?? "—"}</DescriptionItem>
          <DescriptionItem label="Needs heating">{p.needsHeating ? "Yes" : "No"}</DescriptionItem>
          <DescriptionItem label="Heat sensitive">{p.heatSensitive ? "Yes" : "No"}</DescriptionItem>
          <DescriptionItem label="Accepted coatings">
            {p.allowedCoatings.map((c, i) => (
              <span key={c}>
                {i > 0 && ", "}
                <CoatingName code={c} />
              </span>
            ))}
          </DescriptionItem>
        </DescriptionList>
      </CardContent>
    </Card>
  );
}

function CancelDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const cancel = useCancelOrder(order.id);
  const [reason, setReason] = useState("");

  async function submit() {
    try {
      await cancel.mutateAsync(reason.trim());
      toast.success(`${order.reference} cancelled`);
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel {order.reference}?</DialogTitle>
          <DialogDescription>The customer's cargo will not be carried. You can't undo this.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="cancel-reason">Reason</FieldLabel>
          <Textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: customer withdrew the cargo" />
        </Field>
        {cancel.error && (
          <Alert variant="destructive">
            <AlertDescription>{cancel.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Keep order
          </Button>
          <Button variant="destructive" onClick={submit} disabled={!reason.trim()} loading={cancel.isPending}>
            Cancel order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
