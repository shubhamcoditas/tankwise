import { useMemo, useState, type CSSProperties } from "react";
import { FireIcon, WrenchIcon } from "@phosphor-icons/react";
import { formatNumber } from "@/lib/format";

/**
 * A top-down drawing of a ship's cargo tanks.
 *
 * Rows run from the bow (row 1, on the left) to the stern (on the right). The port side is the top lane and
 * the starboard side is the bottom lane, as on a deck plan with the bow pointing left.
 *
 * The component only draws. It takes plain tank data and an optional `cells` map that says what to show in
 * each tank (a cargo name, a colour, how full it is). Vessel pages use it for "last cargo"; voyage pages use it
 * for what is on board. A load planner can use it to show a proposed plan the same way.
 */

export interface TankLayoutTank {
  id: string;
  code: string;
  row: number;
  side: "port" | "starboard";
  capacityM3: number;
  coatingCode?: string;
  heatingAvailable?: boolean;
  inService?: boolean;
  outOfServiceReason?: string | null;
  /** Tanks sharing a wall with this one. Hovering a tank outlines them. */
  adjacentTankIds?: string[];
}

export interface TankCell {
  /** Main line inside the tank, such as the cargo name. */
  label?: string;
  /** Second line, such as "4,200 m³" or a category. */
  sublabel?: string;
  /** A CSS colour for the tank's tint and edge, such as the cargo category colour. */
  colour?: string;
  /** How full the tank is, 0 to 100. Draws a fill bar. */
  fillPct?: number;
  /** Marks the tank for attention, such as a rule a plan breaks. */
  tone?: "warning" | "danger" | "success";
  /** Tooltip text. */
  title?: string;
}

export interface TankLayoutProps {
  tanks: TankLayoutTank[];
  /** What to draw in each tank, by tank id. Tanks without an entry show their capacity and coating. */
  cells?: Record<string, TankCell>;
  selectedId?: string | null;
  onSelect?: (tank: TankLayoutTank) => void;
  /** Turns a coating code into a short label. Defaults to the code itself. */
  coatingLabel?: (code: string) => string;
  /** Colour keys shown under the drawing. */
  legend?: { label: string; colour: string }[];
  /** Accessible name for the drawing. */
  label?: string;
}

export function TankLayout({ tanks, cells = {}, selectedId, onSelect, coatingLabel = (c) => c, legend, label = "Tank layout" }: TankLayoutProps) {
  const [hoverId, setHoverId] = useState<string | null>(null);

  const { rows, byPosition } = useMemo(() => {
    const maxRow = tanks.reduce((m, t) => Math.max(m, t.row), 0);
    const map = new Map<string, TankLayoutTank>();
    for (const t of tanks) map.set(`${t.side}:${t.row}`, t);
    return { rows: Array.from({ length: maxRow }, (_, i) => i + 1), byPosition: map };
  }, [tanks]);

  const hovered = tanks.find((t) => t.id === hoverId);
  const neighbours = new Set(hovered?.adjacentTankIds ?? []);

  if (tanks.length === 0) return <p className="tw-muted">No tanks recorded for this vessel.</p>;

  const renderTank = (side: "port" | "starboard", row: number) => {
    const tank = byPosition.get(`${side}:${row}`);
    if (!tank) return <div key={`${side}${row}`} className="tw-tank tw-tank--empty" aria-hidden="true" />;
    const cell = cells[tank.id];
    const out = tank.inService === false;
    const classes = [
      "tw-tank",
      out && "tw-tank--out",
      cell?.colour && "tw-tank--filled",
      cell?.tone && `tw-tank--${cell.tone}`,
      selectedId === tank.id && "tw-tank--selected",
      neighbours.has(tank.id) && "tw-tank--neighbour",
      onSelect && "tw-tank--clickable",
    ]
      .filter(Boolean)
      .join(" ");
    const title =
      cell?.title ??
      [
        `Tank ${tank.code}: ${formatNumber(tank.capacityM3)} m³`,
        tank.coatingCode && coatingLabel(tank.coatingCode),
        tank.heatingAvailable && "heating",
        out && `out of service${tank.outOfServiceReason ? `: ${tank.outOfServiceReason}` : ""}`,
      ]
        .filter(Boolean)
        .join(" · ");

    const content = (
      <>
        <span className="tw-tank__head">
          <span className="tw-tank__code">{tank.code}</span>
          <span className="tw-tank__icons">
            {tank.heatingAvailable && <FireIcon weight="duotone" size={14} aria-label="Heating" />}
            {out && <WrenchIcon weight="duotone" size={14} aria-label="Out of service" />}
          </span>
        </span>
        {cell?.label ? (
          <>
            <span className="tw-tank__label">{cell.label}</span>
            <span className="tw-tank__sub">{cell.sublabel ?? `${formatNumber(tank.capacityM3)} m³`}</span>
          </>
        ) : (
          <>
            <span className="tw-tank__label">{formatNumber(tank.capacityM3)} m³</span>
            <span className="tw-tank__sub">{out ? "Out of service" : tank.coatingCode ? coatingLabel(tank.coatingCode) : ""}</span>
          </>
        )}
        {cell?.fillPct !== undefined && (
          <span className="tw-tank__fill" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, cell.fillPct))}%` }} />
          </span>
        )}
      </>
    );

    const style = cell?.colour ? ({ "--tank-colour": cell.colour } as CSSProperties) : undefined;
    const common = {
      className: classes,
      style,
      title,
      "data-tank-id": tank.id,
      onMouseEnter: () => setHoverId(tank.id),
      onMouseLeave: () => setHoverId((h) => (h === tank.id ? null : h)),
    };
    return onSelect ? (
      <button key={tank.id} type="button" {...common} onClick={() => onSelect(tank)} aria-pressed={selectedId === tank.id}>
        {content}
      </button>
    ) : (
      <div key={tank.id} {...common}>{content}</div>
    );
  };

  return (
    <figure className="tw-ship" aria-label={label}>
      <div className="tw-ship__scroll">
        <div className="tw-ship__hull" style={{ "--rows": rows.length } as CSSProperties}>
          <div className="tw-ship__bow" aria-hidden="true">
            <span>Bow</span>
          </div>
          <div className="tw-ship__deck">
            <div className="tw-ship__lane-label" aria-hidden="true">Port</div>
            <div className="tw-ship__lane">{rows.map((r) => renderTank("port", r))}</div>
            <div className="tw-ship__rows" aria-hidden="true">
              {rows.map((r) => (
                <span key={r}>Row {r}</span>
              ))}
            </div>
            <div className="tw-ship__lane">{rows.map((r) => renderTank("starboard", r))}</div>
            <div className="tw-ship__lane-label" aria-hidden="true">Starboard</div>
          </div>
          <div className="tw-ship__stern" aria-hidden="true">
            <span>Stern</span>
          </div>
        </div>
      </div>
      {legend && legend.length > 0 && (
        <figcaption className="tw-legend">
          {legend.map((l) => (
            <span key={l.label} className="tw-chip">
              <span className="tw-dot" style={{ background: l.colour }} aria-hidden="true" />
              {l.label}
            </span>
          ))}
          <span className="tw-chip">
            <span className="tw-dot tw-dot--hatched" aria-hidden="true" />
            Out of service
          </span>
        </figcaption>
      )}
    </figure>
  );
}
