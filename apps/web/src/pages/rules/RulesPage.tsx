import { useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Page,
  PageHeader,
  PageState,
  Section,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@coditas-ai/sunset-ui";
import { useReference } from "@/api/dashboard";
import { useAdjacencyRules, useCompatibilityRules, useUpdateAdjacencyRule, useUpdateCompatibilityRule } from "@/api/rules";
import type { AdjacencyRule, CleaningLevel, CompatibilityRule } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { CategoryChip } from "@/components/CategoryChip";
import { DataTable, type Column } from "@/components/DataTable";
import { formatDate, formatUsd, formatUsdCompact, humanize } from "@/lib/format";
import { CLEANING_LEVELS } from "@/lib/labels";
import { useSearchParams } from "react-router";

export function RulesPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "compatibility";
  return (
    <>
      <PageHeader
        title="Safety rules"
        description="The rules every loading plan must follow: what a tank may carry after its last cargo, and which cargoes may not share a wall."
      />
      <Page>
        <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })}>
          <TabsList variant="line">
            <TabsTrigger value="compatibility">Previous cargo</TabsTrigger>
            <TabsTrigger value="adjacency">Neighbouring tanks</TabsTrigger>
          </TabsList>
          <TabsContent value="compatibility">
            <CompatibilityMatrix />
          </TabsContent>
          <TabsContent value="adjacency">
            <AdjacencyTable />
          </TabsContent>
        </Tabs>
      </Page>
    </>
  );
}

function CompatibilityMatrix() {
  const rules = useCompatibilityRules();
  const { data: ref } = useReference();
  const { can } = useAuth();
  const [editing, setEditing] = useState<CompatibilityRule | null>(null);
  const isAdmin = can();

  const byPair = useMemo(() => new Map((rules.data ?? []).map((r) => [`${r.previousCategory}>${r.nextCategory}`, r])), [rules.data]);
  const categories = ref?.categories ?? [];

  if (rules.isLoading || !ref) return <PageState state="loading" title="Loading rules" />;
  if (rules.error) return <PageState state="error" title="Couldn't load the rules" description={rules.error.message} />;

  return (
    <Section>
      <Card>
        <CardHeader>
          <CardTitle>Previous cargo to next cargo</CardTitle>
          <CardDescription>
            Rows are what the tank carried last. Columns are the cargo to load next. Each cell says whether it is allowed, how much cleaning it needs, and what that costs.
            {isAdmin ? " Select a cell to change it." : ""}
          </CardDescription>
        </CardHeader>
        <CardContent collapse={false}>
          <div className="tw-matrix">
            <table>
              <thead>
                <tr>
                  <th aria-label="Previous cargo" />
                  {categories.map((c) => (
                    <th key={c.code} scope="col">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((prev) => (
                  <tr key={prev.code}>
                    <th scope="row">
                      <CategoryChip code={prev.code} />
                    </th>
                    {categories.map((next) => {
                      const r = byPair.get(`${prev.code}>${next.code}`);
                      if (!r) return <td key={next.code}><div className="tw-matrix__cell tw-muted">—</div></td>;
                      const cls = `tw-matrix__cell ${r.allowed ? `tw-matrix__cell--${r.cleaningLevel}` : "tw-matrix__cell--banned"}`;
                      const body = r.allowed ? (
                        <>
                          <span>{humanize(r.cleaningLevel)}</span>
                          {r.cleaningCostUsd > 0 && <span>{formatUsdCompact(r.cleaningCostUsd)} · {r.cleaningHours}h</span>}
                        </>
                      ) : (
                        <span>Banned</span>
                      );
                      const title = `${prev.name} then ${next.name}: ${r.allowed ? `${r.cleaningLevel} cleaning, ${formatUsd(r.cleaningCostUsd)}, ${r.cleaningHours} h` : "not allowed"}`;
                      return (
                        <td key={next.code}>
                          {isAdmin ? (
                            <button type="button" className={cls} title={title} onClick={() => setEditing(r)}>
                              {body}
                            </button>
                          ) : (
                            <div className={cls} title={title}>
                              {body}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tw-legend">
            {CLEANING_LEVELS.map((l) => (
              <span key={l} className="tw-chip">
                <span className={`tw-dot tw-matrix__cell--${l}`} aria-hidden="true" />
                {humanize(l)} cleaning
              </span>
            ))}
            <span className="tw-chip">
              <span className="tw-dot tw-matrix__cell--banned" aria-hidden="true" />
              Not allowed
            </span>
          </div>
        </CardContent>
      </Card>
      {editing && <CompatibilityDialog rule={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

function CompatibilityDialog({ rule, onClose }: { rule: CompatibilityRule; onClose: () => void }) {
  const update = useUpdateCompatibilityRule();
  const [allowed, setAllowed] = useState(rule.allowed);
  const [level, setLevel] = useState<CleaningLevel>(rule.cleaningLevel);
  const [cost, setCost] = useState(String(rule.cleaningCostUsd));
  const [hours, setHours] = useState(String(rule.cleaningHours));
  const valid = Number(cost) >= 0 && Number(hours) >= 0 && cost !== "" && hours !== "";

  async function save() {
    try {
      await update.mutateAsync({ previous: rule.previousCategory, next: rule.nextCategory, allowed, cleaningLevel: level, cleaningCostUsd: Number(cost), cleaningHours: Number(hours) });
      toast.success("Rule saved");
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {humanize(rule.previousCategory)} then {humanize(rule.nextCategory)}
          </DialogTitle>
          <DialogDescription>Applies to every future plan. Last changed {formatDate(rule.updatedAt)}.</DialogDescription>
        </DialogHeader>
        <div className="tw-form">
          <Field orientation="horizontal">
            <Switch id="r-allowed" checked={allowed} onCheckedChange={setAllowed} />
            <FieldLabel htmlFor="r-allowed">Allowed</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="r-level">Cleaning level</FieldLabel>
            <NativeSelect id="r-level" value={level} onChange={(e) => setLevel(e.target.value as CleaningLevel)} disabled={!allowed}>
              {CLEANING_LEVELS.map((l) => (
                <NativeSelectOption key={l} value={l}>
                  {humanize(l)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <div className="tw-form-grid">
            <Field>
              <FieldLabel htmlFor="r-cost">Cleaning cost (USD)</FieldLabel>
              <Input id="r-cost" type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} disabled={!allowed} />
            </Field>
            <Field>
              <FieldLabel htmlFor="r-hours">Cleaning hours</FieldLabel>
              <Input id="r-hours" type="number" min={0} value={hours} onChange={(e) => setHours(e.target.value)} disabled={!allowed} />
            </Field>
          </div>
        </div>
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
            Save rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AdjacencyTable() {
  const rules = useAdjacencyRules();
  const { can } = useAuth();
  const [editing, setEditing] = useState<AdjacencyRule | null>(null);
  const [onlyBanned, setOnlyBanned] = useState(true);
  const rows = (rules.data ?? []).filter((r) => !onlyBanned || !r.canBeAdjacent);

  const columns: Column<AdjacencyRule>[] = [
    { key: "a", header: "Cargo", render: (r) => <CategoryChip code={r.categoryA} /> },
    { key: "b", header: "Next to", render: (r) => <CategoryChip code={r.categoryB} /> },
    { key: "ok", header: "Allowed side by side", render: (r) => (r.canBeAdjacent ? <Badge variant="success" dot>Allowed</Badge> : <Badge variant="destructive" dot>Not allowed</Badge>) },
    { key: "reason", header: "Why", wrap: true, render: (r) => r.reason },
    { key: "updated", header: "Last changed", render: (r) => formatDate(r.updatedAt) },
  ];

  return (
    <Section>
      <Card>
        <CardHeader>
          <CardTitle>Cargoes in neighbouring tanks</CardTitle>
          <CardDescription>
            Tanks that share a wall can pass heat and leaks to each other. Two more rules always apply: a heated cargo never sits next to a heat-sensitive one, and a solvent never sits next to a heated cargo.
          </CardDescription>
        </CardHeader>
        <CardContent collapse={false}>
          <label className="tw-chip">
            <Switch checked={onlyBanned} onCheckedChange={setOnlyBanned} aria-label="Only show pairs that are not allowed" />
            <span style={{ marginLeft: 8 }}>Only show pairs that are not allowed</span>
          </label>
          <DataTable
            columns={columns}
            rows={rules.data ? rows : undefined}
            rowKey={(r) => `${r.categoryA}-${r.categoryB}`}
            loading={rules.isLoading}
            onRowClick={can() ? setEditing : undefined}
            emptyTitle="No adjacency rules"
          />
        </CardContent>
      </Card>
      {editing && <AdjacencyDialog rule={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

function AdjacencyDialog({ rule, onClose }: { rule: AdjacencyRule; onClose: () => void }) {
  const update = useUpdateAdjacencyRule();
  const [ok, setOk] = useState(rule.canBeAdjacent);
  const [reason, setReason] = useState(rule.reason);

  async function save() {
    try {
      await update.mutateAsync({ a: rule.categoryA, b: rule.categoryB, canBeAdjacent: ok, reason: reason.trim() });
      toast.success("Rule saved");
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {humanize(rule.categoryA)} next to {humanize(rule.categoryB)}
          </DialogTitle>
          <DialogDescription>Applies to every future plan.</DialogDescription>
        </DialogHeader>
        <div className="tw-form">
          <Field orientation="horizontal">
            <Switch id="a-ok" checked={ok} onCheckedChange={setOk} />
            <FieldLabel htmlFor="a-ok">Allowed side by side</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="a-reason">Why</FieldLabel>
            <Textarea id="a-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        {update.error && (
          <Alert variant="destructive">
            <AlertDescription>{update.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!reason.trim()} loading={update.isPending}>
            Save rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
