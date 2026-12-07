import "server-only";

export type CoinGeckoPlan = "pro" | "demo" | "public";

// Read at call time so values come from the runtime environment, not the build.
export function coingeckoConfig(): { plan: CoinGeckoPlan; apiKey: string } {
  const apiKey = process.env.COINGECKO_API_KEY?.trim() ?? "";
  if (!apiKey) return { plan: "public", apiKey: "" };
  const plan = process.env.COINGECKO_API_PLAN === "demo" ? "demo" : "pro";
  return { plan, apiKey };
}

export function heliusApiKey(): string {
  return process.env.HELIUS_API_KEY?.trim() ?? "";
}

// Public RPC is only good for single, light calls (last-activity lookups).
export function solanaRpcUrl(): string {
  const key = heliusApiKey();
  if (key) return `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(key)}`;
  return process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
}

// RPC for the chain where kits are recorded (see lib/chain.ts). Token data always
// comes from mainnet; recording can use devnet while testing.
export function recordRpcUrl(devnet: boolean): string {
  const key = heliusApiKey();
  if (devnet) return key ? `https://devnet.helius-rpc.com/?api-key=${encodeURIComponent(key)}` : "https://api.devnet.solana.com";
  return solanaRpcUrl();
}

// Signs session and nonce cookies. Without SESSION_SECRET, development falls back
// to a random per-process secret, so sign-ins reset when the server restarts.
let devSecret: string | null = null;
export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  devSecret ??= crypto.randomUUID() + crypto.randomUUID();
  return devSecret;
}

// How far back to look for developer sells and transfers. CoinGecko allows at
// most 30 days per wallet request, so this becomes ceil(days / 30) requests.
export function lookbackDays(): number {
  const days = Number(process.env.CTO_LOOKBACK_DAYS ?? 90);
  return Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 90;
}

// Jupiter swap API for Checked Buy. The free lite host needs no key; set
// JUPITER_API_KEY to use the keyed host with higher limits.
export function jupiterConfig(): { base: string; apiKey: string; feeBps: number; feeAccount: string } {
  const apiKey = process.env.JUPITER_API_KEY?.trim() ?? "";
  const feeAccount = process.env.JUPITER_FEE_ACCOUNT?.trim() ?? "";
  const bps = Number(process.env.JUPITER_FEE_BPS ?? 0);
  return {
    base: apiKey ? "https://api.jup.ag/swap/v1" : "https://lite-api.jup.ag/swap/v1",
    apiKey,
    // The platform fee is only charged when a fee account is set: Jupiter rejects
    // a fee without one, and a wrong one would fail every swap.
    feeBps: feeAccount && Number.isFinite(bps) ? Math.min(Math.max(Math.round(bps), 0), 100) : 0,
    feeAccount,
  };
}
