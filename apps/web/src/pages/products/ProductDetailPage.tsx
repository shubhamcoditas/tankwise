import { useParams } from "react-router";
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
} from "@coditas-ai/sunset-ui";
import { useReference } from "@/api/dashboard";
import { useProduct } from "@/api/products";
import type { CompatibilityRule } from "@/api/types";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { QueryState } from "@/components/QueryState";
import { formatNumber, formatUsd, formatVolume, humanize } from "@/lib/format";
import { cleaningVariant } from "@/lib/labels";

function ruleColumns(otherKey: "previousCategory" | "nextCategory", otherLabel: string): Column<CompatibilityRule>[] {
  return [
    { key: "other", header: otherLabel, render: (r) => <CategoryChip code={r[otherKey]} /> },
    { key: "allowed", header: "Allowed", render: (r) => (r.allowed ? <Badge variant="success" dot>Allowed</Badge> : <Badge variant="destructive" dot>Not allowed</Badge>) },
    { key: "level", header: "Cleaning", render: (r) => (r.allowed ? <Badge variant={cleaningVariant[r.cleaningLevel]}>{humanize(r.cleaningLevel)}</Badge> : "—") },
    { key: "cost", header: "Cost", align: "numeric", render: (r) => (r.allowed ? formatUsd(r.cleaningCostUsd) : "—") },
    { key: "hours", header: "Hours", align: "numeric", render: (r) => (r.allowed ? r.cleaningHours : "—") },
  ];
}

export function ProductDetailPage() {
  const id = Number(useParams().id);
  const query = useProduct(id);
  const { data: ref } = useReference();

  return (
    <QueryState query={query} loadingTitle="Loading product">
      {(p) => (
        <>
          <PageHeader
            back={{ href: "/products", label: "Back to products" }}
            eyebrow={p.unNumber ? `UN ${p.unNumber}` : "Not classed as dangerous goods"}
            title={p.name}
            badge={
              <>
                {p.needsHeating && <Badge variant="orange">Needs heating</Badge>}
                {p.heatSensitive && <Badge variant="destructive">Heat sensitive</Badge>}
              </>
            }
            description={p.description ?? undefined}
          >
            <StatCardRow wrap>
              <StatCard value={p.category.name} label="Category" description={p.category.edible ? "Edible cargo" : "Chemical cargo"} />
              <StatCard value={p.specificGravity.toFixed(3)} label="Specific gravity" description="Relative to water" />
              <StatCard value={formatNumber(p.stats.ordersLast12Months)} label="Orders in 12 months" description="All customers" />
              <StatCard value={formatVolume(p.stats.volumeLast12MonthsM3)} label="Volume in 12 months" description="Ordered" />
            </StatCardRow>
          </PageHeader>
          <Page>
            <Section>
              <Grid>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Properties</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DescriptionList>
                        <DescriptionItem label="Category">
                          <CategoryChip code={p.categoryCode} />
                        </DescriptionItem>
                        <DescriptionItem label="UN number">{p.unNumber ?? "—"}</DescriptionItem>
                        <DescriptionItem label="IBC ship type">{p.imoShipType ? `Type ${p.imoShipType}` : "Not regulated"}</DescriptionItem>
                        <DescriptionItem label="MARPOL category">{p.marpolCategory ?? "—"}</DescriptionItem>
                        <DescriptionItem label="Flash point">{p.flashPointC !== null ? `${p.flashPointC} °C` : "Not flammable"}</DescriptionItem>
                        <DescriptionItem label="Carriage temperature">
                          {p.minTempC !== null || p.maxTempC !== null ? `${p.minTempC ?? "—"} to ${p.maxTempC ?? "—"} °C` : "Ambient"}
                        </DescriptionItem>
                        <DescriptionItem label="Needs heating">{p.needsHeating ? "Yes" : "No"}</DescriptionItem>
                        <DescriptionItem label="Heat sensitive">{p.heatSensitive ? "Yes" : "No"}</DescriptionItem>
                      </DescriptionList>
                    </CardContent>
                  </Card>
                </GridItem>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Accepted tank coatings</CardTitle>
                      <CardDescription>This product may only go in tanks with one of these linings.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <DescriptionList>
                        {(ref?.coatings ?? []).map((c) => (
                          <DescriptionItem key={c.code} label={c.name}>
                            {p.allowedCoatings.includes(c.code) ? <Badge variant="success" dot>Accepted</Badge> : <Badge variant="secondary">Not accepted</Badge>}
                          </DescriptionItem>
                        ))}
                      </DescriptionList>
                    </CardContent>
                  </Card>
                </GridItem>
              </Grid>
            </Section>
            <Section>
              <Grid>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Loading into a used tank</CardTitle>
                      <CardDescription>What it takes to load {p.category.name.toLowerCase()} after each previous cargo</CardDescription>
                    </CardHeader>
                    <CardContent collapse={false}>
                      <DataTable columns={ruleColumns("previousCategory", "Previous cargo")} rows={p.compatibility.asNext} rowKey={(r) => r.previousCategory} density="compact" rowHighlight={(r) => (r.allowed ? undefined : "destructive")} />
                    </CardContent>
                  </Card>
                </GridItem>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>What can follow it</CardTitle>
                      <CardDescription>Loading each category after {p.category.name.toLowerCase()}</CardDescription>
                    </CardHeader>
                    <CardContent collapse={false}>
                      <DataTable columns={ruleColumns("nextCategory", "Next cargo")} rows={p.compatibility.asPrevious} rowKey={(r) => r.nextCategory} density="compact" rowHighlight={(r) => (r.allowed ? undefined : "destructive")} />
                    </CardContent>
                  </Card>
                </GridItem>
              </Grid>
            </Section>
          </Page>
        </>
      )}
    </QueryState>
  );
}
