import { describe, expect, it } from "vitest";
import { HEADER_ROWS, snapshotRows, snapshotXlsx, type SnapshotSheetInput } from "./snapshot-xlsx";

const input: SnapshotSheetInput = {
  mint: "2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM",
  name: "Claudia",
  symbol: "CLAUDIA",
  decimals: 6,
  supply: 1_000_000_000_000n,
  holders: [
    { owner: "BxSyCeHn7v6JUzRrLonRf2QjVv8TQvHTUa8jfD3VqewA", amount: 400_000_000_000n },
    { owner: "4GELppbfrevo3eQ8nAywmN2irRrCeGTSmQ19vwzyTS8P", amount: 100_000_000_000n },
  ],
  takenAt: new Date("2026-12-12T10:00:00Z"),
  csvSha256: "ab".repeat(32),
  truncated: false,
};

describe("holder spreadsheet", () => {
  it("ranks holders with tokens, share of supply and running share", () => {
    const rows = snapshotRows(input);
    const [rank, wallet, tokens, pct, running] = rows[HEADER_ROWS + 1] as { value: unknown }[];
    expect([rank.value, wallet.value, tokens.value, pct.value, running.value]).toEqual([
      2,
      "4GELppbfrevo3eQ8nAywmN2irRrCeGTSmQ19vwzyTS8P",
      100_000,
      0.1,
      0.5,
    ]);
  });

  it("names the token, the holder count and the canonical CSV's hash", () => {
    const text = snapshotRows(input)
      .slice(0, HEADER_ROWS)
      .flat()
      .map((c) => (c && typeof c === "object" && "value" in c ? String(c.value) : ""))
      .join(" ");
    expect(text).toContain("CLAUDIA (Claudia)");
    expect(text).toContain("2 holders");
    expect(text).toContain("ab".repeat(32));
  });

  it("writes a real .xlsx file", async () => {
    const file = await snapshotXlsx(input);
    expect(file.subarray(0, 2).toString()).toBe("PK");
  });
});
