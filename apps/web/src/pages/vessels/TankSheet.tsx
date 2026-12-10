import { useState } from "react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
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
  PageState,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,

  Textarea,
  toast,
} from "@coditas-ai/sunset-ui";
import { useTank, useUpdateTank } from "@/api/vessels";
import { useAuth } from "@/auth/AuthProvider";
import { CategoryChip, CoatingName } from "@/components/CategoryChip";
import { formatDate, formatUsd, formatVolume, humanize } from "@/lib/format";
import { cleaningVariant } from "@/lib/labels";

/** Side panel with one tank's details, cargo history and cleanings. Planners and operations can take it out of service. */
export function TankSheet({ tankId, vesselId, onClose }: { tankId: string | null; vesselId: string; onClose: () => void }) {
  const query = useTank(tankId);
  const update = useUpdateTank(vesselId);
  const { can } = useAuth();
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState("");
  const tank = query.data;
  const canEdit = can("planner", "operations");

  async function setService(inService: boolean, why?: string) {
    if (!tank) return;
    try {
      await update.mutateAsync({ id: tank.id, inService, outOfServiceReason: why });
      toast.success(inService ? `Tank ${tank.code} is back in service` : `Tank ${tank.code} is out of service`);
      setAskReason(false);
      setReason("");
    } catch (err) {
      toast.error("Couldn't update the tank", { description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <Sheet open={!!tankId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" size="lg">
        <SheetHeader>
          <SheetTitle>{tank ? `Tank ${tank.code}` : "Tank"}</SheetTitle>
          <SheetDescription>{tank ? `${tank.vesselName} · ${humanize(tank.side)} side, row ${tank.row}` : "Loading"}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          {query.isLoading && <PageState state="loading" compact title="Loading tank" />}
          {tank && (
            <div className="tw-form">
              {!tank.inService && (
                <Alert>
                  <AlertDescription>Out of service: {tank.outOfServiceReason ?? "no reason given"}</AlertDescription>
                </Alert>
              )}
              <DescriptionList>
                <DescriptionItem label="Capacity">{formatVolume(tank.capacityM3)}</DescriptionItem>
                <DescriptionItem label="Coating">
                  <CoatingName code={tank.coatingCode} />
                </DescriptionItem>
                <DescriptionItem label="Heating">{tank.heatingAvailable ? "Yes" : "No"}</DescriptionItem>
                <DescriptionItem label="Shares a wall with">{tank.adjacentTanks.map((t) => t.code).join(", ") || "None"}</DescriptionItem>
              </DescriptionList>

              {canEdit && (
                <label className="tw-chip">
                  <Switch
                    checked={tank.inService}
                    disabled={update.isPending}
                    onCheckedChange={(on) => (on ? setService(true) : setAskReason(true))}
                    aria-label="In service"
                  />
                  <span style={{ marginLeft: 8 }}>In service</span>
                </label>
              )}

              <h3>Cargo history</h3>
              {tank.history.length === 0 ? (
                <p className="tw-muted">No cargo recorded.</p>
              ) : (
                <Table density="compact">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cargo</TableHead>
                      <TableHead align="numeric">Volume</TableHead>
                      <TableHead>Loaded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tank.history.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell>
                          {h.productName ?? `Product ${h.productId}`}
                          <div className="tw-small">
                            <CategoryChip code={h.categoryCode} />
                          </div>
                        </TableCell>
                        <TableCell align="numeric">{formatVolume(h.volumeM3)}</TableCell>
                        <TableCell>
                          {formatDate(h.loadedAt)}
                          {h.voyageNumber && <div className="tw-muted tw-small">{h.voyageNumber}</div>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <h3>Cleanings</h3>
              {tank.cleanings.length === 0 ? (
                <p className="tw-muted">No cleanings recorded.</p>
              ) : (
                <Table density="compact">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>From → to</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead align="numeric">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tank.cleanings.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>{formatDate(c.performedAt)}</TableCell>
                        <TableCell>
                          {humanize(c.fromCategory)} → {humanize(c.toCategory)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={cleaningVariant[c.level]}>{humanize(c.level)}</Badge>
                        </TableCell>
                        <TableCell align="numeric">
                          {formatUsd(c.costUsd)}
                          <div className="tw-muted tw-small">{c.hours} h</div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </SheetBody>
      </SheetContent>

      <Dialog open={askReason} onOpenChange={setAskReason}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Take tank {tank?.code} out of service</DialogTitle>
            <DialogDescription>Planners can't use the tank until it is back in service.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="oos-reason">Reason</FieldLabel>
            <Textarea id="oos-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: heating coil repair at next drydock" />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAskReason(false)}>
              Cancel
            </Button>
            <Button onClick={() => setService(false, reason.trim())} disabled={!reason.trim()} loading={update.isPending}>
              Take out of service
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
