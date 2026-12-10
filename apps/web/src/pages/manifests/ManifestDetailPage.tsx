import { useState } from "react";
import { useParams } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  Grid,
  GridItem,
  Link,
  Page,
  PageHeader,
  Section,
  TableCell,
  TableRow,
  toast,
} from "@coditas-ai/sunset-ui";
import { CheckCircleIcon, PrinterIcon, ProhibitIcon } from "@phosphor-icons/react";
import { useIssueManifest, useManifest, useVoidManifest } from "@/api/manifests";
import type { ManifestDetail } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatNumber, formatVolume } from "@/lib/format";

type Line = ManifestDetail["lines"][number];

const columns: Column<Line>[] = [
  { key: "bl", header: "Bill of lading", render: (l) => <span className="tw-mono">{l.billOfLading}</span> },
  { key: "tank", header: "Tank", render: (l) => <strong>{l.tankCode}</strong> },
  { key: "order", header: "Order", render: (l) => <Link href={`/orders/${l.cargoOrderId}`}>{l.orderReference}</Link> },
  { key: "customer", header: "Shipper", render: (l) => l.customerName },
  { key: "product", header: "Cargo", render: (l) => <>{l.productName}{l.unNumber && <span className="tw-muted tw-small"> · UN {l.unNumber}</span>}<div className="tw-small"><CategoryChip code={l.categoryCode} /></div></> },
  { key: "volume", header: "Volume", align: "numeric", render: (l) => formatVolume(l.volumeM3) },
];

export function ManifestDetailPage() {
  const id = Number(useParams().id);
  const query = useManifest(id);
  const issue = useIssueManifest(id);
  const voidIt = useVoidManifest(id);
  const { can } = useAuth();
  const [confirm, setConfirm] = useState<"issue" | "void" | null>(null);

  async function run(action: "issue" | "void") {
    try {
      await (action === "issue" ? issue : voidIt).mutateAsync();
      toast.success(action === "issue" ? "Manifest issued" : "Manifest voided");
    } catch (err) {
      toast.error(action === "issue" ? "Couldn't issue the manifest" : "Couldn't void the manifest", { description: err instanceof Error ? err.message : undefined });
    } finally {
      setConfirm(null);
    }
  }

  return (
    <QueryState query={query} loadingTitle="Loading manifest">
      {(m) => {
        const total = m.lines.reduce((s, l) => s + l.volumeM3, 0);
        return (
          <>
            <div className="tw-no-print">
              <PageHeader
                back={{ href: "/manifests", label: "Back to manifests" }}
                eyebrow={`Cargo manifest · ${m.vessel.name}`}
                title={m.reference}
                badge={<StatusBadge status={m.status} />}
                description={`Voyage ${m.voyage.voyageNumber} · loaded at ${m.port.name}, ${m.port.country}`}
                meta={m.issuedAt ? `Issued ${formatDateTime(m.issuedAt)}` : `Created ${formatDateTime(m.createdAt)}`}
                actions={
                  <>
                    <Button variant="secondary" onClick={() => window.print()}>
                      <PrinterIcon weight="duotone" /> Print
                    </Button>
                    {m.status === "draft" && can("operations") && (
                      <Button onClick={() => setConfirm("issue")}>
                        <CheckCircleIcon weight="duotone" /> Issue
                      </Button>
                    )}
                    {m.status !== "void" && can() && (
                      <Button variant="outline-destructive" onClick={() => setConfirm("void")}>
                        <ProhibitIcon weight="duotone" /> Void
                      </Button>
                    )}
                  </>
                }
              />
            </div>
            <div className="tw-print-only">
              <h1>Cargo manifest {m.reference}</h1>
              <p>
                {m.vessel.name} (IMO {m.vessel.imoNumber}) · voyage {m.voyage.voyageNumber} · {m.port.name}, {m.port.country}
              </p>
            </div>
            <Page>
              <Section>
                <Grid>
                  <GridItem span={12} spanLg={6}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Vessel and voyage</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <DescriptionList>
                          <DescriptionItem label="Vessel">
                            <Link href={`/vessels/${m.vessel.id}`}>{m.vessel.name}</Link>
                          </DescriptionItem>
                          <DescriptionItem label="IMO number">{m.vessel.imoNumber}</DescriptionItem>
                          <DescriptionItem label="Flag">{m.vessel.flag}</DescriptionItem>
                          <DescriptionItem label="Voyage">
                            <Link href={`/voyages/${m.voyage.id}`}>{m.voyage.voyageNumber}</Link>
                          </DescriptionItem>
                        </DescriptionList>
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={6}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Port call</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <DescriptionList>
                          <DescriptionItem label="Port">
                            {m.port.name} ({m.port.unlocode})
                          </DescriptionItem>
                          <DescriptionItem label="Terminal">{m.portCall?.terminalName ?? "—"}</DescriptionItem>
                          <DescriptionItem label="Arrived">{formatDateTime(m.portCall?.ata ?? m.portCall?.eta)}</DescriptionItem>
                          <DescriptionItem label="Departed">{formatDateTime(m.portCall?.atd ?? m.portCall?.etd)}</DescriptionItem>
                        </DescriptionList>
                      </CardContent>
                    </Card>
                  </GridItem>
                </Grid>
              </Section>
              <Section title={`${m.lines.length} lines · ${formatNumber(total)} m³`}>
                <Card>
                  <CardContent collapse={false}>
                    <DataTable
                      columns={columns}
                      rows={m.lines}
                      rowKey={(l) => l.id}
                      emptyTitle="No lines on this manifest"
                      footer={
                        <TableRow>
                          <TableCell colSpan={5}>Total</TableCell>
                          <TableCell align="numeric">{formatVolume(total)}</TableCell>
                        </TableRow>
                      }
                    />
                  </CardContent>
                </Card>
              </Section>
            </Page>
            <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{confirm === "issue" ? `Issue ${m.reference}?` : `Void ${m.reference}?`}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {confirm === "issue" ? "The manifest goes to the terminal and can no longer be edited." : "The manifest stops being valid. You can't undo this."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction variant={confirm === "void" ? "destructive" : "default"} onClick={() => confirm && run(confirm)}>
                    {confirm === "issue" ? "Issue manifest" : "Void manifest"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        );
      }}
    </QueryState>
  );
}
