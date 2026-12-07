import { describe, expect, it } from "vitest";
import { compact, formatDate, formatDateTime, percent, plural, shortAddress, usd } from "./format";
import { holdingsPath } from "./timeline";

describe("format", () => {
  it("shortens addresses to the first and last four characters", () => {
    expect(shortAddress("4fXr9TqZbLk2mWc8VhN3sJ7yPdA5uEoK1gRtBxQ6pump")).toBe("4fXr…pump");
    expect(shortAddress("short")).toBe("short");
  });

  it("formats dates in UTC", () => {
    expect(formatDate("2026-12-03T23:59:00Z")).toBe("Dec 3, 2026");
    expect(formatDateTime("2026-12-03T14:20:00.000Z")).toBe("Dec 3, 2026, 14:20 UTC");
  });

  it("formats numbers for tables", () => {
    expect(compact(18_200_000)).toBe("18.2M");
    expect(compact(4_000_000)).toBe("4.0M");
    expect(compact(950)).toBe("950");
    expect(usd(12_400.4)).toBe("$12,400");
    expect(usd(3.456)).toBe("$3.46");
    expect(percent(6.2)).toBe("6.20%");
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(3, "day")).toBe("3 days");
  });
});

describe("holdingsPath", () => {
  const start = Date.parse("2026-09-01T00:00:00Z");
  const end = Date.parse("2026-12-01T00:00:00Z");

  it("walks back from today's balance through each change", () => {
    const path = holdingsPath(
      0,
      [
        { at: "2026-10-01T00:00:00Z", delta: -50, kind: "transfer-out" },
        { at: "2026-09-10T00:00:00Z", delta: -100, kind: "sale" },
      ],
      start,
      end,
    );
    expect(path.map((p) => p.value)).toEqual([150, 50, 0, 0]);
    expect(path[1].t).toBe(Date.parse("2026-09-10T00:00:00Z"));
  });

  it("never goes below zero when history is incomplete", () => {
    const path = holdingsPath(10, [{ at: "2026-10-01T00:00:00Z", delta: 500, kind: "buy" }], start, end);
    expect(path.map((p) => p.value)).toEqual([0, 10, 10]);
  });
});
