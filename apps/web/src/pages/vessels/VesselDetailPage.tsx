import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  Grid,
  GridItem,
  Page,
  PageHeader,
  Section,
  StatCard,
  StatCardRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@coditas-ai/sunset-ui";
import { FireIcon } from "@phosphor-icons/react";
import { useReference } from "@/api/dashboard";
import { useVessel, useVesselCertificates, useVesselInspections, useVesselTanks, useVesselVoyages } from "@/api/vessels";
import type { Certificate, Inspection, TankWithCargo, VesselDetail, VoyageRow } from "@/api/types";
import { CategoryChip, CoatingName } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { StatusBadge } from "@/components/StatusBadge";
import { TankLayout, type TankCell } from "@/components/TankLayout";
import { formatDate, formatDateRange, formatNumber, formatUsdCompact, formatVolume, humanize } from "@/lib/format";
import { TankSheet } from "./TankSheet";

export function VesselDetailPage() {
  const { id = "" } = useParams();
  const query = useVessel(id);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "overview";

  return (
    <QueryState query={query} loadingTitle="Loading vessel">
      {(v) => (
        <>
          <PageHeader
            back={{ href: "/vessels", label: "Back to vessels" }}
            eyebrow={`${v.id} · IMO ${v.imoNumber}`}
            title={v.name}
            badge={<StatusBadge status={v.status} />}
            description={`${v.flag} flag · built ${v.builtYear} by ${v.shipyard} · managed by ${v.manager}`}
            meta={v.currentVoyage ? `On voyage ${v.currentVoyage.voyageNumber}` : "Not on a voyage"}
          >
            <StatCardRow wrap>
              <StatCard value={formatNumber(v.stats.tankCount)} label="Cargo tanks" description={`${v.stats.heatedTanks} with heating`} />
              <StatCard value={formatVolume(v.stats.totalCapacityM3)} label="Total capacity" description={`${formatVolume(v.stats.availableCapacityM3)} in service`} />
              <StatCard value={formatNumber(v.stats.tanksOutOfService)} label="Tanks out of service" description={v.stats.tanksOutOfService ? "See the Tanks tab" : "All tanks usable"} />
              <StatCard value={formatNumber(v.stats.voyagesCompleted)} label="Voyages completed" description="Since joining the fleet" />
              <StatCard value={formatUsdCompact(v.stats.freightYtdUsd)} label="Freight this year" description="Loaded and delivered" />
            </StatCardRow>
          </PageHeader>
          <Page>
            <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })}>
              <TabsList variant="line">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="tanks" count={v.stats.tankCount}>
                  Tanks
                </TabsTrigger>
                <TabsTrigger value="voyages">Voyages</TabsTrigger>
                <TabsTrigger value="certificates">Certificates</TabsTrigger>
                <TabsTrigger value="inspections">Inspections</TabsTrigger>
              </TabsList>
              <TabsContent value="overview">
                <Overview vessel={v} />
              </TabsContent>
              <TabsContent value="tanks">
                <TanksTab vesselId={v.id} />
              </TabsContent>
              <TabsContent value="voyages">
                <VoyagesTab vesselId={v.id} />
              </TabsContent>
              <TabsContent value="certificates">
                <CertificatesTab vesselId={v.id} />
              </TabsContent>
              <TabsContent value="inspections">
                <InspectionsTab vesselId={v.id} />
              </TabsContent>
            </Tabs>
          </Page>
        </>
      )}
    </QueryState>
  );
}

function Overview({ vessel: v }: { vessel: VesselDetail }) {
  return (
    <Section>
      <Grid>
        <GridItem span={12} spanLg={6}>
          <Card>
            <CardHeader>
              <CardTitle>Particulars</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList>
                <DescriptionItem label="Vessel ID">{v.id}</DescriptionItem>
                <DescriptionItem label="IMO number">{v.imoNumber}</DescriptionItem>
                <DescriptionItem label="Flag">{v.flag}</DescriptionItem>
                <DescriptionItem label="Built">
                  {v.builtYear}, {v.shipyard}
                </DescriptionItem>
                <DescriptionItem label="Deadweight">{formatNumber(v.dwt)} t</DescriptionItem>
                <DescriptionItem label="Length overall">{v.loaM} m</DescriptionItem>
                <DescriptionItem label="Beam">{v.beamM} m</DescriptionItem>
                <DescriptionItem label="Draft">{v.draftM} m</DescriptionItem>
                <DescriptionItem label="Ice class">{v.iceClass ?? "None"}</DescriptionItem>
              </DescriptionList>
            </CardContent>
          </Card>
        </GridItem>
        <GridItem span={12} spanLg={6}>
          <Card>
            <CardHeader>
              <CardTitle>Management and crew</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList>
                <DescriptionItem label="Manager">{v.manager}</DescriptionItem>
                <DescriptionItem label="Master">{v.captain}</DescriptionItem>
                <DescriptionItem label="Crew">{v.crewCount}</DescriptionItem>
                <DescriptionItem label="Home port">{v.homePort ? `${v.homePort.name}, ${v.homePort.country}` : "—"}</DescriptionItem>
                <DescriptionItem label="Status">{humanize(v.status)}</DescriptionItem>
                <DescriptionItem label="Current voyage">{v.currentVoyage?.voyageNumber ?? "None"}</DescriptionItem>
              </DescriptionList>
            </CardContent>
          </Card>
        </GridItem>
      </Grid>
    </Section>
  );
}

function TanksTab({ vesselId }: { vesselId: string }) {
  const query = useVesselTanks(vesselId);
  const { data: ref } = useReference();
  const [selected, setSelected] = useState<string | null>(null);

  const colourOf = (code: string) => ref?.categories.find((c) => c.code === code)?.colour ?? "var(--sunset-muted-foreground)";
  const coatingLabel = (code: string) => ref?.coatings.find((c) => c.code === code)?.name ?? humanize(code);

  const cells = useMemo(() => {
    const out: Record<string, TankCell> = {};
    for (const t of query.data ?? []) {
      if (!t.lastCargo) continue;
      out[t.id] = { label: t.lastCargo.productName, sublabel: `${formatNumber(t.capacityM3)} m³ · last cargo`, colour: colourOf(t.lastCargo.categoryCode) };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, ref]);

  const legend = useMemo(() => {
    const codes = new Set((query.data ?? []).map((t) => t.lastCargo?.categoryCode).filter(Boolean) as string[]);
    return (ref?.categories ?? []).filter((c) => codes.has(c.code)).map((c) => ({ label: c.name, colour: c.colour }));
  }, [query.data, ref]);

  const columns: Column<TankWithCargo>[] = [
    { key: "code", header: "Tank", render: (t) => <strong>{t.code}</strong> },
    { key: "side", header: "Side", render: (t) => humanize(t.side) },
    { key: "row", header: "Row", align: "numeric", render: (t) => t.row },
    { key: "capacity", header: "Capacity", align: "numeric", render: (t) => formatVolume(t.capacityM3) },
    { key: "coating", header: "Coating", render: (t) => <CoatingName code={t.coatingCode} /> },
    { key: "heating", header: "Heating", render: (t) => (t.heatingAvailable ? <Badge variant="orange">Heated</Badge> : <span className="tw-muted">No</span>) },
    { key: "last", header: "Last cargo", render: (t) => (t.lastCargo ? <>{t.lastCargo.productName}<div className="tw-small"><CategoryChip code={t.lastCargo.categoryCode} /></div></> : <span className="tw-muted">Clean</span>) },
    { key: "service", header: "Service", render: (t) => (t.inService ? <Badge variant="success" dot>In service</Badge> : <Badge variant="warning" dot>Out of service</Badge>) },
  ];

  return (
    <QueryState query={query} loadingTitle="Loading tanks">
      {(tanks) => (
        <>
          <Section>
            <Card>
              <CardHeader>
                <CardTitle>Tank layout</CardTitle>
                <CardDescription>
                  Seen from above with the bow on the left. Each tank shows its last cargo. Hover a tank to see the tanks that share a wall with it. <FireIcon weight="duotone" size={14} /> means the tank has heating.
                </CardDescription>
              </CardHeader>
              <CardContent collapse={false}>
                <TankLayout tanks={tanks} cells={cells} selectedId={selected} onSelect={(t) => setSelected(t.id)} coatingLabel={coatingLabel} legend={legend} label="Cargo tanks" />
              </CardContent>
            </Card>
          </Section>
          <Section title="All tanks">
            <Card>
              <CardContent collapse={false}>
                <DataTable columns={columns} rows={tanks} rowKey={(t) => t.id} onRowClick={(t) => setSelected(t.id)} density="compact" rowHighlight={(t) => (t.inService ? undefined : "warning")} />
              </CardContent>
            </Card>
          </Section>
          <TankSheet tankId={selected} vesselId={vesselId} onClose={() => setSelected(null)} />
        </>
      )}
    </QueryState>
  );
}

function VoyagesTab({ vesselId }: { vesselId: string }) {
  const [page, setPage] = useState(1);
  const query = useVesselVoyages(vesselId, { page, pageSize: 10, sort: "startDate", order: "desc" });
  const navigate = useNavigate();
  const columns: Column<VoyageRow>[] = [
    { key: "number", header: "Voyage", render: (v) => <strong>{v.voyageNumber}</strong> },
    { key: "status", header: "Status", render: (v) => <StatusBadge status={v.status} /> },
    { key: "dates", header: "Dates", render: (v) => formatDateRange(v.startDate, v.endDate) },
    { key: "route", header: "Route", render: (v) => (v.route?.length ? v.route.join(" → ") : "—") },
    { key: "orders", header: "Orders", align: "numeric", render: (v) => v.orderCount },
    { key: "volume", header: "Volume", align: "numeric", render: (v) => formatVolume(v.volumeM3) },
    { key: "freight", header: "Freight", align: "numeric", render: (v) => formatUsdCompact(v.freightUsd) },
  ];
  return (
    <Section>
      <Card>
        <CardContent collapse={false}>
          <DataTable
            columns={columns}
            rows={query.data?.data}
            rowKey={(v) => v.id}
            loading={query.isFetching}
            onRowClick={(v) => navigate(`/voyages/${v.id}`)}
            emptyTitle="No voyages yet"
            paging={{ page, pageSize: 10, total: query.data?.total ?? 0, onPageChange: setPage, label: "voyages" }}
          />
        </CardContent>
      </Card>
    </Section>
  );
}

function expiryBadge(c: Certificate) {
  if (c.daysToExpiry < 0) return <Badge variant="destructive" dot>Expired</Badge>;
  if (c.daysToExpiry <= 30) return <Badge variant="destructive">{c.daysToExpiry} days left</Badge>;
  if (c.daysToExpiry <= 90) return <Badge variant="warning">{c.daysToExpiry} days left</Badge>;
  return <Badge variant="success" dot>Valid</Badge>;
}

function CertificatesTab({ vesselId }: { vesselId: string }) {
  const query = useVesselCertificates(vesselId);
  const columns: Column<Certificate>[] = [
    { key: "type", header: "Certificate", render: (c) => <strong>{c.type}</strong> },
    { key: "ref", header: "Reference", render: (c) => <span className="tw-mono">{c.reference}</span> },
    { key: "issuer", header: "Issued by", render: (c) => c.issuedBy },
    { key: "issued", header: "Issued", render: (c) => formatDate(c.issuedOn) },
    { key: "expires", header: "Expires", render: (c) => formatDate(c.expiresOn) },
    { key: "status", header: "Status", render: expiryBadge },
  ];
  return (
    <Section>
      <Card>
        <CardContent collapse={false}>
          <DataTable columns={columns} rows={query.data} rowKey={(c) => c.id} loading={query.isLoading} emptyTitle="No certificates recorded" />
        </CardContent>
      </Card>
    </Section>
  );
}

function InspectionsTab({ vesselId }: { vesselId: string }) {
  const query = useVesselInspections(vesselId);
  const columns: Column<Inspection>[] = [
    { key: "date", header: "Date", render: (i) => formatDate(i.inspectedOn) },
    { key: "type", header: "Type", render: (i) => <Badge variant="outline">{i.type === "class_survey" ? "Class survey" : i.type === "internal" ? "Internal" : i.type}</Badge> },
    { key: "port", header: "Port", render: (i) => i.portName ?? "At sea" },
    { key: "inspector", header: "Inspector", render: (i) => i.inspector },
    { key: "obs", header: "Observations", align: "numeric", render: (i) => i.observations },
    { key: "detained", header: "Result", render: (i) => (i.detained ? <Badge variant="destructive">Detained</Badge> : i.observations === 0 ? <Badge variant="success">Clean</Badge> : <Badge variant="secondary">Passed</Badge>) },
    { key: "summary", header: "Summary", wrap: true, render: (i) => <span className="tw-small">{i.summary}</span> },
  ];
  return (
    <Section>
      <Card>
        <CardContent collapse={false}>
          <DataTable columns={columns} rows={query.data} rowKey={(i) => i.id} loading={query.isLoading} emptyTitle="No inspections recorded" />
        </CardContent>
      </Card>
    </Section>
  );
}
