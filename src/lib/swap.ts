// Pure helpers for Checked Buy: amounts, validation and plain-language errors.
// The Jupiter calls themselves live in swap-server.ts.

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const LAMPORTS_PER_SOL = 1_000_000_000;
export const MIN_BUY_SOL = 0.001;
export const MAX_BUY_SOL = 100;
export const AMOUNT_PRESETS = [0.1, 0.5, 1] as const;

export type SwapQuote = {
  // What the user pays and gets, in whole tokens.
  inSol: number;
  outAmount: number;
  minOut: number;
  priceImpactPct: number;
  feeBps: number;
  route: string[];
  usdValue: number | null;
};

// SOL to lamports without floating-point drift (0.1 SOL is 100,000,000, not 99,999,999).
export function solToLamports(sol: number): bigint {
  return BigInt(Math.round(sol * LAMPORTS_PER_SOL));
}

// A raw integer token amount to whole tokens.
export function fromUnits(raw: string, decimals: number): number {
  const big = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  return Number(big / base) + Number(big % base) / Number(base);
}

export function checkBuyAmount(sol: number): string | null {
  if (!Number.isFinite(sol) || sol <= 0) return "Enter an amount of SOL.";
  if (sol < MIN_BUY_SOL) return `The smallest buy is ${MIN_BUY_SOL} SOL.`;
  if (sol > MAX_BUY_SOL) return `The largest buy here is ${MAX_BUY_SOL} SOL.`;
  return null;
}

// Jupiter simulates every swap before returning it. Turn its errors into
// something a buyer can act on, before the wallet ever opens.
export function simulationMessage(error: string | null | undefined): string | null {
  if (!error) return null;
  if (/insufficient|not enough|0x1\b|lamports/i.test(error) || /may not be used to pay transaction fees/i.test(error)) {
    return "Your wallet doesn’t have enough SOL for this buy plus network fees.";
  }
  if (/slippage|0x1771|6001/i.test(error)) return "The price moved too much while preparing the swap. Try again.";
  return "This swap would fail if sent. Try a smaller amount or try again in a moment.";
}

// Tokens whose issuer keeps mint and freeze authority by design: regulated
// stablecoins, bridged assets and liquid-staking tokens. Their authorities aren't
// a red flag, so buying them needs an acknowledgement instead of being blocked,
// and the dashboard doesn't flag them.
export const ISSUER_CONTROLLED = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // WBTC (Wormhole)
  "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", // cbBTC (Coinbase)
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs", // WETH (Wormhole)
  "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", // mSOL
  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // JitoSOL
  "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", // bSOL
]);

export type BuyGate = {
  // Why buying is blocked outright, or null.
  blocked: string | null;
  // Risks the buyer must tick "I understand" for before Buy works.
  acknowledge: string[];
};

type GateReport = {
  mint: string;
  token: unknown | null;
  market?: { liquidityUsd: number | null; pools: unknown[] } | null;
  checks?: { id: string; values: { value: string }[] }[];
  warnings?: { severity: string; title: string }[];
  confidence?: { label: string };
};

// What the buy panel allows for a report. The report's own findings decide:
// a freeze authority blocks (holders may never be able to sell), other serious
// risks and low data confidence need one acknowledgement.
export function buyGate(report: GateReport): BuyGate {
  if (!report.token) return { blocked: "We couldn’t read this token, so we can’t check it before you buy.", acknowledge: [] };
  const freezeOn = report.checks?.find((c) => c.id === "freezeAuthority")?.values.some((v) => v.value === "On") ?? false;
  const stable = ISSUER_CONTROLLED.has(report.mint);
  if (freezeOn && !stable) return { blocked: "Buying is blocked: this token’s freeze authority is on, so holders could be stopped from selling.", acknowledge: [] };
  if (report.market && (report.market.pools.length === 0 || !report.market.liquidityUsd)) return { blocked: "There’s no market with liquidity to buy this token from.", acknowledge: [] };

  const acknowledge = (report.warnings ?? []).filter((w) => w.severity === "danger" && !/frozen/i.test(w.title)).map((w) => w.title);
  if (freezeOn && stable) acknowledge.unshift("The issuer can freeze this token in any wallet");
  if (report.confidence?.label === "Low") acknowledge.push("Sources disagree on several of this token’s numbers");
  return { blocked: null, acknowledge };
}
