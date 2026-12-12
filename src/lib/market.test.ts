import { describe, expect, it } from "vitest";
import type { TokenInfo, TokenMarket, TokenPool } from "./coingecko";
import type { AssetInfo } from "./helius";
import { confidenceFor, crossChecks, summarizeMarket, warningsFor, type CheckInput } from "./market";

const MINT = "4fXr9TqZbLk2mWc8VhN3sJ7yPdA5uEoK1gRtBxQ6pump";

const pool = (address: string, priceUsd: number, reserve: number, extra: Partial<TokenPool["attributes"]> = {}, quote = false): TokenPool => ({
  attributes: {
    address,
    name: `${address} / SOL`,
    pool_created_at: "2026-09-01T00:00:00Z",
    base_token_price_usd: quote ? 150 : priceUsd,
    quote_token_price_usd: quote ? priceUsd : 150,
    reserve_in_usd: reserve,
    volume_usd: { h24: 50_000 },
    price_change_percentage: { h24: -4.2 },
    transactions: { h24: { buys: 300, sells: 250, buyers: 120, sellers: 90 } },
    ...extra,
  },
  relationships: {
    base_token: { data: { id: quote ? "solana_So11111111111111111111111111111111111111112" : `solana_${MINT}` } },
    quote_token: { data: { id: quote ? `solana_${MINT}` : "solana_So11111111111111111111111111111111111111112" } },
    dex: { data: { id: "raydium" } },
  },
});

const token: TokenMarket = {
  name: "Luma Frog",
  symbol: "LUMA",
  coingecko_coin_id: null,
  normalized_total_supply: 1_000_000_000,
  price_usd: 0.0004,
  fdv_usd: 400_000,
  market_cap_usd: null,
  total_reserve_in_usd: 80_000,
  volume_usd: { h24: 100_000 },
};

const info = { address: MINT, symbol: "LUMA", holders: { count: 3400 }, mint_authority: "no", freeze_authority: "no" } as TokenInfo;
const asset: AssetInfo = { name: "Luma Frog", symbol: "LUMA", mutable: false, updateAuthorities: [], supply: 1_000_000_000_000_000n, decimals: 6, mintAuthority: null, freezeAuthority: null };
const pools = [pool("PoolA", 0.000401, 60_000), pool("PoolB", 0.000399, 20_000, {}, true)];

const input: CheckInput = { mint: MINT, token, pools, info, asset, supply: 1_000_000_000, snapshot: { holderCount: 3412, truncated: false } };
const byId = (checks: ReturnType<typeof crossChecks>) => Object.fromEntries(checks.map((c) => [c.id, c]));

describe("market summary", () => {
  it("reads the token's side of each pool, whether it's the base or the quote token", () => {
    const m = summarizeMarket(MINT, token, pools)!;
    expect(m.pools.map((p) => p.priceUsd)).toEqual([0.000401, 0.000399]);
    expect(m.liquidityUsd).toBe(80_000);
    expect(m.trades24h).toBe(1100);
    expect(m.priceChange24h).toBe(-4.2);
  });

  it("falls back to pool data when CoinGecko's token totals are missing", () => {
    const m = summarizeMarket(MINT, null, pools)!;
    expect(m.priceUsd).toBe(0.000401);
    expect(m.volume24h).toBe(100_000);
    expect(summarizeMarket(MINT, null, null)).toBeNull();
  });
});

describe("cross-checks", () => {
  it("passes when every source agrees", () => {
    const c = byId(crossChecks(input));
    for (const id of ["price", "supply", "holders", "mintAuthority", "freezeAuthority", "identity"]) expect(c[id].status, id).toBe("match");
    expect(c.marketCap.status).toBe("one-source");
    expect(confidenceFor(crossChecks(input))).toMatchObject({ score: 100, label: "High", mismatches: 0 });
  });

  it("flags a pool trading far from CoinGecko's price, ignoring small pools", () => {
    expect(byId(crossChecks({ ...input, pools: [...pools, pool("Dust", 0.01, 50)] })).price.status).toBe("match");
    // Under 2% of all pool liquidity: a long-tail pair whose implied price drifts.
    expect(byId(crossChecks({ ...input, pools: [...pools, pool("Pair", 0.0006, 1_500)] })).price.status).toBe("match");
    // Paired with another memecoin instead of SOL or a stablecoin.
    const meme = pool("Meme", 0.0009, 40_000);
    meme.relationships!.quote_token = { data: { id: "solana_Meme111111111111111111111111111111111pump" } };
    expect(byId(crossChecks({ ...input, pools: [...pools, meme] })).price.status).toBe("match");
    const c = byId(crossChecks({ ...input, pools: [...pools, pool("Off", 0.0006, 5_000)] }));
    expect(c.price.status).toBe("mismatch");
    expect(c.price.values[1].source).toContain("Off");
  });

  it("flags supply, holder and authority disagreements", () => {
    const c = byId(
      crossChecks({ ...input, supply: 900_000_000, snapshot: { holderCount: 5000, truncated: false }, asset: { ...asset, mintAuthority: "Auth1111111111111111111111111111111111111111" } }),
    );
    expect(c.supply.status).toBe("mismatch");
    expect(c.holders.status).toBe("mismatch");
    expect(c.mintAuthority.status).toBe("mismatch");
    expect(c.mintAuthority.values).toEqual([
      { source: "CoinGecko", value: "Off" },
      { source: "On-chain", value: "On" },
    ]);
  });

  it("only compares the ticker when the chain reports one", () => {
    expect(byId(crossChecks({ ...input, asset: { ...asset, symbol: null } })).identity.status).toBe("one-source");
  });

  it("doesn't compare holder counts against a cut-short snapshot", () => {
    expect(byId(crossChecks({ ...input, snapshot: { holderCount: 20_000, truncated: true } })).holders.status).toBe("one-source");
  });

  it("weights authority mismatches double and needs three comparisons for a score", () => {
    const checks = crossChecks({ ...input, asset: { ...asset, freezeAuthority: "Auth1111111111111111111111111111111111111111" } });
    // 6 compared: 5 agree; weights 1+1+1+2+2+1 = 8, agreeing 6.
    expect(confidenceFor(checks)).toMatchObject({ score: 75, label: "Medium", mismatches: 1 });
    expect(confidenceFor(crossChecks({ ...input, token: null, pools: null, asset: null, snapshot: null })).label).toBe("Not enough data");
  });
});

describe("warnings", () => {
  const base = { market: summarizeMarket(MINT, token, pools), checks: crossChecks(input), developerHoldingPct: 0, developerSold: false, metadataMutable: false, topHolders: null, now: new Date("2026-12-05T00:00:00Z") };

  it("stays quiet for a healthy token", () => {
    expect(warningsFor(base)).toEqual([]);
  });

  it("puts dangers first: mint authority, thin liquidity, a big developer bag", () => {
    const checks = crossChecks({ ...input, asset: { ...asset, mintAuthority: "Auth1111111111111111111111111111111111111111" }, info: { ...info, mint_authority: "yes" } });
    const w = warningsFor({ ...base, checks, market: { ...base.market!, liquidityUsd: 4_000 }, developerHoldingPct: 12, developerSold: true });
    expect(w.map((x) => x.severity)).toEqual(["danger", "danger", "danger", "caution", "caution"]);
    expect(w[0].title).toBe("Someone can still make more tokens");
  });

  it("spots wash-trading patterns and concentrated holders", () => {
    const titles = warningsFor({
      ...base,
      market: { ...base.market!, volume24h: 900_000, liquidityUsd: 50_000, traders24h: 12 },
      topHolders: [
        { pct: 30, label: "Raydium pool" },
        { pct: 25, label: null },
        { pct: 20, label: null },
      ],
    }).map((x) => x.title);
    expect(titles).toContain("Today’s trading is 18× the money in its pools");
    expect(titles).toContain("$900,000 of trading came from 12 wallets or fewer");
    expect(titles).toContain("The biggest wallets own 45.0%");
  });

  it("notes new launches and source disagreements", () => {
    const checks = crossChecks({ ...input, supply: 900_000_000 });
    const titles = warningsFor({ ...base, checks, market: { ...base.market!, launchedAt: "2026-12-04T12:00:00Z" } }).map((x) => x.title);
    expect(titles).toEqual(["Started trading less than a day ago", "Sources disagree on total supply"]);
  });
});
