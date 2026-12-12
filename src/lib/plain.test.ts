import { describe, expect, it } from "vitest";
import type { EvidenceReport } from "./evidence";
import { inShort, overallRating, safetyChecks } from "./plain";
import { SAMPLE_REPORT } from "./sample-report";

const byId = (r: EvidenceReport) => Object.fromEntries(safetyChecks(r).map((c) => [c.id, c.status]));

describe("safety checks", () => {
  it("passes a healthy token", () => {
    expect(byId(SAMPLE_REPORT)).toEqual({ mint: "pass", freeze: "pass", liquidity: "pass", trading: "pass", holders: "pass", developer: "pass", data: "pass", age: "pass" });
  });

  it("fails authorities, thin liquidity, fake-looking trading and big holders", () => {
    const r: EvidenceReport = {
      ...SAMPLE_REPORT,
      checks: SAMPLE_REPORT.checks!.map((c) => (c.id === "mintAuthority" || c.id === "freezeAuthority" ? { ...c, values: [{ source: "On-chain", value: "On" }] } : c)),
      market: { ...SAMPLE_REPORT.market!, liquidityUsd: 5000, volume24h: 200_000 },
      snapshot: { ...SAMPLE_REPORT.snapshot!, top: [{ owner: "a", amount: "1", pct: 30, label: null }, { owner: "b", amount: "1", pct: 15, label: null }] },
      developer: { ...SAMPLE_REPORT.developer!, holdingPct: 12, snapshotHoldingPct: 12 },
    };
    expect(byId(r)).toMatchObject({ mint: "fail", freeze: "fail", liquidity: "fail", trading: "fail", holders: "fail", developer: "fail" });
    expect(overallRating(r)).toMatchObject({ level: "danger", title: "High risk" });
  });

  it("treats issuer-controlled tokens' authorities as a note, not a failure", () => {
    const usdc: EvidenceReport = {
      ...SAMPLE_REPORT,
      mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      checks: SAMPLE_REPORT.checks!.map((c) => (c.id === "freezeAuthority" ? { ...c, values: [{ source: "On-chain", value: "On" }] } : c)),
    };
    expect(byId(usdc).freeze).toBe("warn");
  });

  it("marks missing data as unknown rather than guessing", () => {
    const r: EvidenceReport = { ...SAMPLE_REPORT, checks: [], market: null, snapshot: null, developer: null, confidence: undefined };
    expect(Object.values(byId(r)).every((s) => s === "unknown")).toBe(true);
    expect(overallRating(r).level).toBe("unknown");
  });
});

describe("rating and summary", () => {
  it("calls a clean token free of red flags, and a new one careful", () => {
    expect(overallRating(SAMPLE_REPORT).level).toBe("ok");
    const fresh = { ...SAMPLE_REPORT, market: { ...SAMPLE_REPORT.market!, launchedAt: "2026-12-03T12:00:00.000Z" } };
    expect(overallRating(fresh)).toMatchObject({ level: "careful", title: "Be careful" });
  });

  it("writes short plain sentences, ending with the main concern", () => {
    const fresh = { ...SAMPLE_REPORT, market: { ...SAMPLE_REPORT.market!, launchedAt: "2026-12-03T12:00:00.000Z" } };
    const lines = inShort(fresh);
    expect(lines[0]).toBe("One LUMA costs $0.000412. That’s up 6.8% since yesterday.");
    expect(lines).toContain("3,412 wallets own some.");
    expect(lines).toContain("It passes 7 of 8 safety checks.");
    expect(lines.at(-1)).toMatch(/^Watch out: it started trading less than a day ago/);
  });
});
