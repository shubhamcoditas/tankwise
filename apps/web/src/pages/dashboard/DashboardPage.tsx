import { useNavigate } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Grid,
  GridItem,
  Page,
  PageHeader,
  Section,
  ShareBar,
  StatCard,
  StatCardRow,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Timeline,
  TimelineItem,
  type ChartConfig,
} from "@coditas-ai/sunset-ui";
import { BoatIcon, CurrencyDollarIcon, DropIcon, NavigationArrowIcon, BroomIcon, CubeIcon } from "@phosphor-icons/react";
import { useDashboard } from "@/api/dashboard";
import { QueryState } from "@/components/QueryState";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatDateTime, formatMonth, formatNumber, formatUsdCompact, formatVolume, humanize, relativeDays } from "@/lib/format";
import { purposeLabel } from "@/lib/labels";
import { useAuth } from "@/auth/AuthProvider";

const revenueConfig = {
  freightUsd: { label: "Freight", color: "var(--sunset-chart-1)" },
  cleaningUsd: { label: "Cleaning cost", color: "var(--sunset-chart-4)" },
} satisfies ChartConfig;

const volumeConfig = { volumeM3: { label: "Volume (m³)", color: "var(--sunset-chart-2)" } } satisfies ChartConfig;

const statusTones: Record<string, "info" | "warning" | "default" | "success" | "muted"> = {
  open: "info",
  planned: "warning",
  loaded: "default",
  delivered: "success",
  cancelled: "muted",
};

export function DashboardPage() {
  const query = useDashboard();
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Dashboard" description={`Good to see you, ${user?.name.split(" ")[0] ?? ""}. Here is the fleet today.`} />
      <Page>
        <QueryState query={query} loadingTitle="Loading the dashboard">
          {(d) => (
            <>
              <StatCardRow wrap>
                <StatCard icon={<BoatIcon weight="duotone" />} value={formatNumber(d.stats.activeVessels)} label="Active vessels" description={`${formatVolume(d.stats.totalCapacityM3)} capacity`} href="/vessels" />
                <StatCard icon={<DropIcon weight="duotone" />} value={formatNumber(d.stats.openOrders)} label="Open orders" description={`${formatVolume(d.stats.openVolumeM3)} waiting`} href="/orders?status=open" />
                <StatCard icon={<NavigationArrowIcon weight="duotone" />} value={formatNumber(d.stats.voyagesInProgress)} label="Voyages under way" description="Ships at sea or in port" href="/voyages?status=in_progress" />
                <StatCard icon={<CurrencyDollarIcon weight="duotone" />} value={formatUsdCompact(d.stats.freightYtdUsd)} label="Freight this year" description="Loaded and delivered orders" />
                <StatCard icon={<BroomIcon weight="duotone" />} value={formatUsdCompact(d.stats.cleaningCostYtdUsd)} label="Cleaning this year" description="Tank washing between cargoes" href="/cleanings" />
              </StatCardRow>

              <Section>
                <Grid>
                  <GridItem span={12} spanLg={8}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Freight and cleaning by month</CardTitle>
                        <CardDescription>Last 12 months, in US dollars</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer config={revenueConfig} height={260}>
                          <BarChart data={d.revenueByMonth} accessibilityLayer>
                            <CartesianGrid vertical={false} />
                            <XAxis dataKey="month" tickLine={false} axisLine={false} tickFormatter={formatMonth} />
                            <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => formatUsdCompact(v)} />
                            <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => formatMonth(String(v))} />} />
                            <ChartLegend content={<ChartLegendContent />} />
                            <Bar dataKey="freightUsd" fill="var(--color-freightUsd)" radius={4} />
                            <Bar dataKey="cleaningUsd" fill="var(--color-cleaningUsd)" radius={4} />
                          </BarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={4}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Orders by status</CardTitle>
                        <CardDescription>{formatNumber(d.ordersByStatus.reduce((s, o) => s + o.count, 0))} orders in all</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ShareBar
                          segments={d.ordersByStatus.map((o) => ({ label: humanize(o.status), value: o.count, tone: statusTones[o.status] }))}
                          legend={false}
                        />
                        <div className="tw-table">
                          <Table density="compact">
                            <TableBody>
                              {d.ordersByStatus.map((o) => (
                                <TableRow key={o.status} clickable onClick={() => navigate(`/orders?status=${o.status}`)}>
                                  <TableCell>
                                    <StatusBadge status={o.status} />
                                  </TableCell>
                                  <TableCell align="numeric">{formatNumber(o.count)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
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
                        <CardTitle icon={<CubeIcon weight="duotone" />}>Volume by cargo category</CardTitle>
                        <CardDescription>Loaded and delivered, last 12 months</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer config={volumeConfig} height={280}>
                          <BarChart data={d.volumeByCategory} layout="vertical" accessibilityLayer margin={{ left: 8 }}>
                            <CartesianGrid horizontal={false} />
                            <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNumber(v)} />
                            <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={110} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="volumeM3" radius={4}>
                              {d.volumeByCategory.map((c) => (
                                <Cell key={c.categoryCode} fill={c.colour} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={6}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Upcoming port calls</CardTitle>
                        <CardDescription>The next 10 arrivals</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Table density="compact" bleed>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Vessel</TableHead>
                              <TableHead>Port</TableHead>
                              <TableHead>Purpose</TableHead>
                              <TableHead align="right">ETA</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {d.upcomingPortCalls.map((c) => (
                              <TableRow key={c.id} clickable onClick={() => navigate(`/voyages/${c.voyageId}`)}>
                                <TableCell>
                                  {c.vesselName}
                                  <div className="tw-muted tw-small">{c.voyageNumber}</div>
                                </TableCell>
                                <TableCell>{c.portName}</TableCell>
                                <TableCell>{purposeLabel[c.purpose]}</TableCell>
                                <TableCell align="right">
                                  {formatDateTime(c.eta)}
                                  <div className="tw-muted tw-small">{relativeDays(c.eta)}</div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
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
                        <CardTitle>Certificates expiring soon</CardTitle>
                        <CardDescription>Within the next 90 days</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {d.expiringCertificates.length === 0 ? (
                          <p className="tw-muted">No certificates expire in the next 90 days.</p>
                        ) : (
                          <Table density="compact" bleed>
                            <TableBody>
                              {d.expiringCertificates.map((c) => (
                                <TableRow key={c.id} clickable onClick={() => navigate(`/vessels/${c.vesselId}?tab=certificates`)}>
                                  <TableCell>
                                    {c.type}
                                    <div className="tw-muted tw-small">{c.vesselName}</div>
                                  </TableCell>
                                  <TableCell align="right" tone={relativeDays(c.expiresOn).includes("ago") ? "destructive" : "warning"}>
                                    {formatDate(c.expiresOn)}
                                    <div className="tw-small">{relativeDays(c.expiresOn)}</div>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </CardContent>
                    </Card>
                  </GridItem>
                  <GridItem span={12} spanLg={6}>
                    <Card>
                      <CardHeader>
                        <CardTitle>Recent activity</CardTitle>
                        <CardDescription>What the team changed lately</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Timeline variant="log">
                          {d.recentActivity.map((a, i) => (
                            <TimelineItem key={a.id} actor={a.userName ?? "System"} title={a.summary} time={formatDateTime(a.createdAt)} current={i === 0} />
                          ))}
                        </Timeline>
                      </CardContent>
                    </Card>
                  </GridItem>
                </Grid>
              </Section>
            </>
          )}
        </QueryState>
      </Page>
    </>
  );
}
