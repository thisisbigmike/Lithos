import { describe, expect, it } from "vitest";
import type { Confidence, Warning } from "./market";
import { SAMPLE_REPORT } from "./sample-report";
import { buyGate, checkBuyAmount, fromUnits, simulationMessage, solToLamports } from "./swap";

const withFreeze = (on: boolean) =>
  SAMPLE_REPORT.checks!.map((c) => (c.id === "freezeAuthority" ? { ...c, values: [{ source: "On-chain", value: on ? "On" : "Off" }] } : c));

describe("amounts", () => {
  it("converts SOL to lamports without float drift", () => {
    expect(solToLamports(0.1)).toBe(100_000_000n);
    expect(solToLamports(0.3)).toBe(300_000_000n);
    expect(solToLamports(1.5)).toBe(1_500_000_000n);
  });

  it("reads raw token amounts, including ones past 2^53", () => {
    expect(fromUnits("3255213933350", 6)).toBeCloseTo(3255213.93335, 5);
    expect(fromUnits("123", 0)).toBe(123);
    expect(fromUnits("9007199254740993000000", 9)).toBeCloseTo(9007199254740.993, 0);
  });

  it("keeps buys between the limits", () => {
    expect(checkBuyAmount(0.5)).toBeNull();
    expect(checkBuyAmount(0)).toMatch(/Enter/);
    expect(checkBuyAmount(0.0001)).toMatch(/smallest/);
    expect(checkBuyAmount(500)).toMatch(/largest/);
  });
});

describe("simulation errors", () => {
  it("explains failures in plain words", () => {
    expect(simulationMessage(null)).toBeNull();
    expect(simulationMessage("This account may not be used to pay transaction fees")).toMatch(/enough SOL/);
    expect(simulationMessage("custom program error: 0x1771")).toMatch(/price moved/);
    expect(simulationMessage("something odd")).toMatch(/would fail/);
  });
});

describe("buy gate", () => {
  it("lets a clean token through with nothing to acknowledge", () => {
    expect(buyGate(SAMPLE_REPORT)).toEqual({ blocked: null, acknowledge: [] });
  });

  it("blocks a token whose holders can be frozen", () => {
    const gate = buyGate({ ...SAMPLE_REPORT, checks: withFreeze(true) });
    expect(gate.blocked).toMatch(/freeze authority is on/);
  });

  it("asks for an acknowledgement instead for regulated stablecoins", () => {
    const usdc = { ...SAMPLE_REPORT, mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", checks: withFreeze(true) };
    expect(buyGate(usdc)).toEqual({ blocked: null, acknowledge: ["The issuer can freeze this token in any wallet"] });
  });

  it("blocks tokens with no readable data or no market", () => {
    expect(buyGate({ ...SAMPLE_REPORT, token: null }).blocked).toMatch(/couldn’t read/);
    expect(buyGate({ ...SAMPLE_REPORT, market: { ...SAMPLE_REPORT.market!, pools: [] } }).blocked).toMatch(/no market/);
  });

  it("needs an acknowledgement for serious risks and low data confidence", () => {
    const warnings: Warning[] = [
      { severity: "danger", title: "More tokens can still be minted", detail: "", source: "" },
      { severity: "caution", title: "Launched less than a day ago", detail: "", source: "" },
    ];
    const confidence: Confidence = { score: 40, label: "Low", compared: 5, mismatches: 3 };
    const gate = buyGate({ ...SAMPLE_REPORT, warnings, confidence });
    expect(gate).toEqual({ blocked: null, acknowledge: ["More tokens can still be minted", "Sources disagree on several of this token’s numbers"] });
  });
});
