import type { TokenInfo, TokenMarket, TokenPool } from "./coingecko";
import { deriveSignals, verdictFor, type DeveloperExit, type EvidenceReport } from "./evidence";
import { confidenceFor, crossChecks, summarizeMarket, warningsFor } from "./market";

// A made-up report for the "Sample report" link and the landing page. The token,
// wallets and transactions don't exist; the UI shows a banner and no explorer links.

const MINT = "4fXr9TqZbLk2mWc8VhN3sJ7yPdA5uEoK1gRtBxQ6pump";
const DEV = "9mQvXk3aT7LpN2bR8sDfW4yHc6JeZ1uGq5oVhKq1Zr";
const GENERATED = "2026-12-03T14:20:00.000Z";

const sells: DeveloperExit["sells"] = [
  { at: "2026-09-08T11:02:00.000Z", tx: "3pQmZbN8cWv2fXa9TqLk4dRh7sJe5uYg1oPiKy6tV7Ka", amount: 18_200_000, usd: 6950, dex: "Raydium" },
  { at: "2026-09-15T16:40:00.000Z", tx: "2hWxR5kPq9TbN3mZc8VfL1sJa7dGe4uYo6iKyXt2c4Tn", amount: 9_600_000, usd: 3880, dex: "Jupiter" },
  { at: "2026-09-27T08:15:00.000Z", tx: "6tRbH2mWq8NcZ5vXk3aPf9sLd1gJe7uYo4iKyTq2m2Lp", amount: 5_100_000, usd: 1570, dex: "Raydium" },
];

const transfersOut: DeveloperExit["transfersOut"] = [
  { at: "2026-10-02T19:30:00.000Z", tx: "4nVeK8pQz3TbW6mXc1RfL9sJa5dGh2uYo7iKyNt3x9Qa", amount: 4_000_000, to: "7hKdM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7w3Ns" },
  { at: "2026-10-19T09:12:00.000Z", tx: "5Yk2Ht7pQz3TbW6mXc1RfL9sJa4dGe8uNo2iKyVq5h8Qe", amount: 2_500_000, to: "Bq8rV3nTq6XbM9mZc2WfL7sJa4dGe1uYo8iPkHy5t5Jm" },
];

const developer: DeveloperExit = {
  address: DEV,
  holdingPct: 0,
  snapshotHoldingPct: 0,
  holdingNow: 0,
  lastActivity: { at: "2026-10-19T09:12:00.000Z", signature: transfersOut[1].tx },
  daysInactive: 45,
  sells,
  transfersOut,
  events: [
    ...sells.map((s) => ({ at: s.at, delta: -s.amount, kind: "sale" as const })),
    ...transfersOut.map((t) => ({ at: t.at, delta: -(t.amount ?? 0), kind: "transfer-out" as const })),
  ],
  soldAmount: 32_900_000,
  soldUsd: 12_400,
  lookbackDays: 90,
  walletHistoryChecked: true,
};

const token: EvidenceReport["token"] = {
  name: "Luma Frog",
  symbol: "LUMA",
  imageUrl: null,
  gtScore: null,
  holderCount: 3412,
  distribution: { top_10: 21.4, "11_20": 8.7, "21_40": 9.1, rest: 60.8 },
  mintAuthority: "no",
  freezeAuthority: "no",
  websites: [],
  twitter: null,
  telegram: null,
};

const metadata = { mutable: false, updateAuthorities: [] };

const TOP: [string, number, string | null][] = [
  ["HWHv7pQz3TbW6mXc1RfL9sJa4dGe8uNo2iKyVqXrpZ9y", 62_000_000, "Raydium pool"],
  ["5tGhR8kPq9TbN3mZc8VfL1sJa7dGe4uYo6iKyXt2k2Pw", 29_000_000, null],
  ["Hx7mB2nTq6XbM9mZc2WfL7sJa4dGe1uYo8iPkHy5r4Dz", 24_000_000, null],
  ["ASTyK8pQz3TbW6mXc1RfL9sJa5dGh2uYo7iKyNt3bF5n", 21_000_000, "MEXC hot wallet"],
  ["8qLsH2mWq8NcZ5vXk3aPf9sLd1gJe7uYo4iKyTq2n6Vb", 18_000_000, null],
  ["Cw3tV3nTq6XbM9mZc2WfL7sJa4dGe1uYo8iPkHy5j9Hy", 16_000_000, null],
  ["6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd", 14_000_000, "Takeover lead"],
  ["2bNfK8pQz3TbW6mXc1RfL9sJa5dGh2uYo7iKyNt3p7Xe", 12_000_000, null],
  ["Ak5rH2mWq8NcZ5vXk3aPf9sLd1gJe7uYo4iKyTq2y3Mc", 10_000_000, null],
  ["Fm9dV3nTq6XbM9mZc2WfL7sJa4dGe1uYo8iPkHy5s8Uq", 8_000_000, null],
];

const SOL = "solana_So11111111111111111111111111111111111111112";
const samplePool = (address: string, name: string, dex: string, price: number, reserve: number, volume: number, tx: [number, number, number, number], created: string): TokenPool => ({
  attributes: {
    address,
    name,
    pool_created_at: created,
    base_token_price_usd: price,
    quote_token_price_usd: 182.4,
    reserve_in_usd: reserve,
    volume_usd: { h24: volume },
    price_change_percentage: { h24: 6.8 },
    transactions: { h24: { buys: tx[0], sells: tx[1], buyers: tx[2], sellers: tx[3] } },
  },
  relationships: { base_token: { data: { id: `solana_${MINT}` } }, quote_token: { data: { id: SOL } }, dex: { data: { id: dex } } },
});

const marketToken: TokenMarket = {
  name: "Luma Frog",
  symbol: "LUMA",
  coingecko_coin_id: null,
  normalized_total_supply: 1_000_000_000,
  price_usd: 0.000412,
  fdv_usd: 412_000,
  market_cap_usd: null,
  total_reserve_in_usd: 96_300,
  volume_usd: { h24: 58_200 },
};
const pools = [
  samplePool("HWHv7pQz3TbW6mXc1RfL9sJa4dGe8uNo2iKyVqXrpZ9y", "LUMA / SOL", "raydium", 0.000413, 81_500, 49_100, [412, 377, 233, 198], "2026-08-21T10:04:00.000Z"),
  samplePool("Pm4kV3nTq6XbM9mZc2WfL7sJa4dGe1uYo8iPkHy5q2Lu", "LUMA / SOL", "meteora", 0.000409, 14_800, 9_100, [61, 48, 40, 35], "2026-09-02T18:30:00.000Z"),
];
// CoinGecko's holder count lags the fresh on-chain count, so the sample shows one disagreement.
const sampleInfo = { address: MINT, symbol: "LUMA", holders: { count: 2980 }, mint_authority: "no", freeze_authority: "no" } as TokenInfo;
const market = summarizeMarket(MINT, marketToken, pools);
const checks = crossChecks({
  mint: MINT,
  token: marketToken,
  pools,
  info: sampleInfo,
  asset: { name: "Luma Frog", symbol: "LUMA", mutable: false, updateAuthorities: [], supply: 1_000_000_000_000_000n, decimals: 6, mintAuthority: null, freezeAuthority: null },
  supply: 1_000_000_000,
  snapshot: { holderCount: 3412, truncated: false },
});

const signals = deriveSignals({ mint: MINT, developer, metadata, token, mintAuthority: null, hasSnapshot: true });

export const SAMPLE_REPORT: EvidenceReport = {
  mint: MINT,
  generatedAt: GENERATED,
  token,
  supply: 1_000_000_000,
  developer,
  metadata,
  snapshot: {
    takenAt: GENERATED,
    sha256: "9f2c4e7a1b3d5f60c8e2a4b6d8f0a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5",
    holderCount: 3412,
    accountCount: 3598,
    truncated: false,
    decimals: 6,
    top: TOP.map(([owner, amount, label]) => ({ owner, amount: String(amount), pct: amount / 10_000_000, label })),
  },
  market,
  checks,
  confidence: confidenceFor(checks),
  warnings: warningsFor({
    market,
    checks,
    developerHoldingPct: 0,
    developerSold: true,
    metadataMutable: false,
    topHolders: TOP.map(([, amount, label]) => ({ pct: amount / 10_000_000, label })),
    now: new Date(GENERATED),
  }),
  signals,
  verdict: verdictFor(signals, developer),
  missing: [],
  errors: [],
};
