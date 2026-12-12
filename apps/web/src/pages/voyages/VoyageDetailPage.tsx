import { useMemo } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Grid,
  GridItem,
  Link,
  Page,
  PageHeader,
  Section,
  StatCard,
  StatCardRow,
  Timeline,
  TimelineItem,
  toast,
} from "@coditas-ai/sunset-ui";
import { CaretDownIcon } from "@phosphor-icons/react";
import { useReference } from "@/api/dashboard";
import { useVesselTanks } from "@/api/vessels";
import { useUpdateVoyage, useVoyage } from "@/api/voyages";
import type { ManifestRow, VoyageDetail, VoyageStatus } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { StatusBadge } from "@/components/StatusBadge";
import { TankLayout, type TankCell } from "@/components/TankLayout";
import { formatDateRange, formatNumber, formatShortDateTime, formatPct, formatUsd, formatVolume, humanize } from "@/lib/format";
import { purposeLabel } from "@/lib/labels";
import { orderColumns } from "../orders/orderColumns";

/** Which status a voyage can move to from each status. */
const NEXT_STATUS: Record<VoyageStatus, VoyageStatus[]> = {
  planned: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  cancelled: [],
};

const manifestColumns: Column<ManifestRow>[] = [
  { key: "ref", header: "Manifest", render: (m) => <strong className="tw-mono">{m.reference}</strong> },
  { key: "port", header: "Port", render: (m) => m.portName },
  { key: "lines", header: "Lines", align: "numeric", render: (m) => m.lineCount },
  { key: "volume", header: "Volume", align: "numeric", render: (m) => formatVolume(m.totalVolumeM3) },
  { key: "status", header: "Status", render: (m) => <StatusBadge status={m.status} /> },
];

export function VoyageDetailPage() {
  const id = Number(useParams().id);
  const query = useVoyage(id);
  const update = useUpdateVoyage(id);
  const { can } = useAuth();
  const navigate = useNavigate();

  async function setStatus(status: VoyageStatus) {
    try {
      await update.mutateAsync({ status });
      toast.success(`Voyage is now ${humanize(status).toLowerCase()}`);
    } catch (err) {
      toast.error("Couldn't change the status", { description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <QueryState query={query} loadingTitle="Loading voyage">
      {(v) => {
        const next = NEXT_STATUS[v.status];
        return (
          <>
            <PageHeader
              back={{ href: "/voyages", label: "Back to voyages" }}
              eyebrow={`Voyage · ${v.vessel.name}`}
              title={v.voyageNumber}
              badge={<StatusBadge status={v.status} />}
              description={formatDateRange(v.startDate, v.endDate)}
              meta={v.notes ?? undefined}
              actions={
                can("planner", "operations") &&
                next.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger>
                      <Button variant="secondary" loading={update.isPending}>
                        Change status <CaretDownIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuLabel>Move to</DropdownMenuLabel>
                      {next.map((s) => (
                        <DropdownMenuItem key={s} onSelect={() => setStatus(s)}>
                          {humanize(s)}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              }
            >
              <StatCardRow wrap>
                <StatCard value={formatVolume(v.stats.volumeM3)} label="Cargo booked" description={`${v.orders.length} orders on this voyage`} />
                <StatCard value={formatPct(v.stats.utilisationPct)} label="Tank space used" description="Of in-service capacity" />
                <StatCard value={formatUsd(v.stats.freightUsd)} label="Freight" description="All orders on this voyage" />
                <StatCard value={formatUsd(v.stats.cleaningCostUsd)} label="Cleaning cost" description={`Tank washing, ${v.stats.cleaningHours} h`} />
                <StatCard
                  value={formatUsd(v.stats.netRevenueUsd)}
                  label="Net revenue"
                  description={`Freight − cleaning cost − ${formatUsd(v.stats.cleaningTimeChargeUsd)} time charge ($200 per cleaning hour)`}
                />
              </StatCardRow>
            </PageHeader>
            <Page>
              <Section>
                <TankLoadsCard voyage={v} />
              </Section>
              <Section>
                <Grid>
                  <GridItem span={12} spanLg={5}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Port calls</CardTitle>
                        <CardDescription>
                          <Link href={`/vessels/${v.vessel.id}`}>{v.vessel.name}</Link> · {v.portCalls.length} calls
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {v.portCalls.length === 0 ? (
                          <p className="tw-muted">No port calls planned yet.</p>
                        ) : (
                          <Timeline variant="day">
                            {v.portCalls.map((c) => (
                              <TimelineItem key={c.id} time={formatShortDateTime(c.ata ?? c.eta)} title={`${c.portName} · ${purposeLabel[c.purpose]}`} current={!!c.ata && !c.atd}>
                                {c.terminalName ?? "Terminal to be confirmed"}
                                {c.ata ? " · arrived" : " · expected"}
                                {c.atd ? `, left ${formatShortDateTime(c.atd)}` : `, due out ${formatShortDateTime(c.etd)}`}
                              </TimelineItem>
                            ))}
                          </Timeline>
                        )}
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={7}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Manifests</CardTitle>
                        <CardDescription>One per loading port call</CardDescription>
                      </CardHeader>
                      <CardContent collapse={false}>
                        <DataTable columns={manifestColumns} rows={v.manifests} rowKey={(m) => m.id} onRowClick={(m) => navigate(`/manifests/${m.id}`)} emptyTitle="No manifests yet" density="compact" />
                      </CardContent>
                    </Card>
                  </GridItem>
                </Grid>
              </Section>
              <Section title="Orders on this voyage">
                <Card>
                  <CardContent collapse={false}>
                    <DataTable columns={orderColumns(["voyage"])} rows={v.orders} rowKey={(o) => o.id} onRowClick={(o) => navigate(`/orders/${o.id}`)} emptyTitle="No orders on this voyage yet" />
                  </CardContent>
                </Card>
              </Section>
            </Page>
          </>
        );
      }}
    </QueryState>
  );
}

function TankLoadsCard({ voyage }: { voyage: VoyageDetail }) {
  const tanks = useVesselTanks(voyage.vesselId);
  const { data: ref } = useReference();

  const { cells, legend } = useMemo(() => {
    const colour = (code: string) => ref?.categories.find((c) => c.code === code)?.colour ?? "var(--sunset-muted-foreground)";
    const capacity = new Map((tanks.data ?? []).map((t) => [t.id, t.capacityM3]));
    const out: Record<string, TankCell> = {};
    const codes = new Set<string>();
    for (const l of voyage.tankLoads) {
      codes.add(l.categoryCode);
      const cap = capacity.get(l.tankId) ?? l.volumeM3;
      out[l.tankId] = {
        label: l.productName,
        sublabel: `${formatNumber(l.volumeM3)} m³ · ${Math.round((l.volumeM3 / cap) * 100)}%`,
        title: `${l.tankCode}: ${l.productName}, ${formatNumber(l.volumeM3)} of ${formatNumber(cap)} m³`,
        colour: colour(l.categoryCode),
        fillPct: (l.volumeM3 / cap) * 100,
      };
    }
    const legend = (ref?.categories ?? []).filter((c) => codes.has(c.code)).map((c) => ({ label: c.name, colour: c.colour }));
    return { cells: out, legend };
  }, [voyage.tankLoads, tanks.data, ref]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cargo in tanks</CardTitle>
        <CardDescription>
          {voyage.tankLoads.length ? `${voyage.tankLoads.length} tanks loaded. The bar at the foot of each tank shows how full it is.` : "Nothing loaded yet."}
        </CardDescription>
      </CardHeader>
      <CardContent collapse={false}>
        {tanks.data && <TankLayout tanks={tanks.data} cells={cells} legend={legend} coatingLabel={(c) => ref?.coatings.find((x) => x.code === c)?.name ?? c} label="Cargo in tanks" />}
      </CardContent>
    </Card>
  );
}
