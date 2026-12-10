import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SunsetProvider } from "@coditas-ai/sunset-ui";
import { TankLayout, type TankLayoutTank } from "./TankLayout";

const tanks: TankLayoutTank[] = [
  { id: "t1", code: "1P", row: 1, side: "port", capacityM3: 800 },
  { id: "t2", code: "1S", row: 1, side: "starboard", capacityM3: 800 },
  { id: "t3", code: "2P", row: 2, side: "port", capacityM3: 1000, inService: false, outOfServiceReason: "Coating repair" },
  { id: "t4", code: "2S", row: 2, side: "starboard", capacityM3: 1000 },
];

describe("TankLayout", () => {
  it("draws every tank and its cargo", () => {
    render(
      <SunsetProvider theme="light">
        <TankLayout tanks={tanks} cells={{ t1: { label: "Benzene", colour: "red" } }} />
      </SunsetProvider>,
    );
    for (const t of tanks) expect(screen.getByText(t.code)).toBeInTheDocument();
    expect(screen.getByText("Benzene")).toBeInTheDocument();
    expect(screen.getByText("Row 2")).toBeInTheDocument();
  });

  it("reports the tank the user picks", () => {
    const onSelect = vi.fn();
    render(
      <SunsetProvider theme="light">
        <TankLayout tanks={tanks} onSelect={onSelect} />
      </SunsetProvider>,
    );
    fireEvent.click(screen.getByText("2S"));
    expect(onSelect).toHaveBeenCalledWith(tanks[3]);
  });
});
