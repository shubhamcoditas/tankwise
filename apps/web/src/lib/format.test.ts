import { describe, expect, it } from "vitest";
import { formatDate, formatDateRange, formatUsd, formatUsdCompact, formatVolume, humanize } from "./format";

describe("format helpers", () => {
  it("formats money", () => {
    expect(formatUsd(194513)).toBe("$194,513");
    expect(formatUsdCompact(4_800_000)).toBe("$4.8M");
    expect(formatUsdCompact(312_000)).toBe("$312K");
  });

  it("formats volume in cubic metres", () => {
    expect(formatVolume(12500)).toBe("12,500 m³");
  });

  it("formats plain dates without a timezone shift", () => {
    expect(formatDate("2026-03-14")).toBe("14 Mar 2026");
    expect(formatDate(null)).toBe("—");
  });

  it("shortens a range inside one month", () => {
    expect(formatDateRange("2026-03-14", "2026-03-20")).toBe("14–20 Mar 2026");
  });

  it("turns codes into words", () => {
    expect(humanize("in_progress")).toBe("In progress");
  });
});
