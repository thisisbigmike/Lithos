import { describe, expect, it } from "vitest";
import { aggregateByOwner, formatUnits, percentOf, sha256Hex, snapshotCsv } from "./snapshot";

describe("aggregateByOwner", () => {
  it("merges accounts per owner, drops empty ones and sorts by amount then owner", () => {
    const holders = aggregateByOwner([
      { owner: "B", amount: 5n },
      { owner: "A", amount: 3n },
      { owner: "A", amount: 2n },
      { owner: "C", amount: 0n },
      { owner: "D", amount: 9n },
    ]);
    expect(holders).toEqual([
      { owner: "D", amount: 9n },
      { owner: "A", amount: 5n },
      { owner: "B", amount: 5n },
    ]);
  });
});

describe("formatUnits", () => {
  it("places the decimal point and trims trailing zeros", () => {
    expect(formatUnits(1_500_000n, 6)).toBe("1.5");
    expect(formatUnits(42n, 6)).toBe("0.000042");
    expect(formatUnits(7_000_000n, 6)).toBe("7");
    expect(formatUnits(123n, 0)).toBe("123");
  });

  it("keeps precision beyond Number.MAX_SAFE_INTEGER", () => {
    expect(formatUnits(123_456_789_012_345_678_901n, 9)).toBe("123456789012.345678901");
  });
});

describe("snapshotCsv and sha256Hex", () => {
  it("produces the same hash for the same holders in any input order", async () => {
    const a = snapshotCsv(aggregateByOwner([{ owner: "X", amount: 1n }, { owner: "Y", amount: 2n }]), 0);
    const b = snapshotCsv(aggregateByOwner([{ owner: "Y", amount: 2n }, { owner: "X", amount: 1n }]), 0);
    expect(a).toBe("owner,amount_raw,amount\nY,2,2\nX,1,1\n");
    expect(await sha256Hex(a)).toBe(await sha256Hex(b));
  });

  it("matches the standard SHA-256 test vector", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("percentOf", () => {
  it("returns a percentage with two decimals", () => {
    expect(percentOf(1n, 3n)).toBe(33.33);
    expect(percentOf(0n, 10n)).toBe(0);
    expect(percentOf(5n, 0n)).toBe(0);
  });
});
