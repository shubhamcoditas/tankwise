import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useCustomer } from "@/api/customers";
import { useOrders } from "@/api/orders";
import { useAuth } from "@/auth/AuthProvider";
import { DataTable } from "@/components/DataTable";
import { FilterSelect } from "@/components/Filters";
import { QueryState } from "@/components/QueryState";
import { formatDate, formatNumber, formatUsd, formatUsdCompact, formatVolume, humanize } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/labels";
import { orderColumns } from "../orders/orderColumns";
import { CustomerFormDialog } from "./CustomerFormDialog";

export function CustomerDetailPage() {
  const id = Number(useParams().id);
  const query = useCustomer(id);
  const { can } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const orders = useOrders({ customerId: id, page, pageSize: 10, status, sort: "laycanStart", order: "desc" });

  return (
    <QueryState query={query} loadingTitle="Loading customer">
      {(c) => (
        <>
          <PageHeader
            back={{ href: "/customers", label: "Back to customers" }}
            eyebrow={c.segment}
            title={c.name}
            badge={c.active ? <Badge variant="success" dot>Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
            description={`${c.country} · customer since ${formatDate(c.createdAt)}`}
            actions={
              can("commercial") && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <PencilSimpleIcon weight="duotone" /> Edit customer
                </Button>
              )
            }
          >
            <StatCardRow wrap>
              <StatCard value={formatNumber(c.stats.orderCount)} label="Orders" description="All time" />
              <StatCard value={formatNumber(c.stats.openOrders)} label="Open orders" description="Not yet on a voyage" />
              <StatCard value={formatUsdCompact(c.stats.freightLast12MonthsUsd)} label="Freight, 12 months" description="Booked" />
              <StatCard value={formatVolume(c.stats.volumeLast12MonthsM3)} label="Volume, 12 months" description="Booked" />
            </StatCardRow>
          </PageHeader>
          <Page>
            <Section>
              <Grid>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Contact</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DescriptionList>
                        <DescriptionItem label="Name">{c.contactName}</DescriptionItem>
                        <DescriptionItem label="Email">{c.contactEmail}</DescriptionItem>
                        <DescriptionItem label="Phone">{c.phone}</DescriptionItem>
                      </DescriptionList>
                    </CardContent>
                  </Card>
                </GridItem>
                <GridItem span={12} spanLg={6}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Commercial terms</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DescriptionList>
                        <DescriptionItem label="Payment terms">{c.paymentTermsDays} days</DescriptionItem>
                        <DescriptionItem label="Credit limit">{formatUsd(c.creditLimitUsd)}</DescriptionItem>
                        <DescriptionItem label="Segment">{c.segment}</DescriptionItem>
                      </DescriptionList>
                    </CardContent>
                  </Card>
                </GridItem>
              </Grid>
            </Section>
            <Section
              title="Orders"
              action={
                <FilterSelect
                  label="Status"
                  allLabel="All statuses"
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    setPage(1);
                  }}
                  options={ORDER_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
                />
              }
            >
              <Card>
                <CardContent collapse={false}>
                  <DataTable
                    columns={orderColumns(["customer"])}
                    rows={orders.data?.data}
                    rowKey={(o) => o.id}
                    loading={orders.isFetching}
                    onRowClick={(o) => navigate(`/orders/${o.id}`)}
                    filtered={!!status}
                    emptyTitle="No orders yet"
                    paging={{ page, pageSize: 10, total: orders.data?.total ?? 0, onPageChange: setPage, label: "orders" }}
                  />
                </CardContent>
              </Card>
            </Section>
          </Page>
          {editing && <CustomerFormDialog customer={c} onClose={() => setEditing(false)} />}
        </>
      )}
    </QueryState>
  );
}
