import { describe, expect, it } from "vitest";
import { buyPnl, holdingFlags, KNOWN_MINTS, mergeFeed, parseSimplePrices, soldShare, sortHoldings, summarize, type Holding, type Trade } from "./dashboard";

const SOL = KNOWN_MINTS.SOL;
const BONK = KNOWN_MINTS.BONK;
const MEME = "4nudep46jxo3zfFX17dtVGDSrw2PGGHuVioxXLbypump";
const FAKE_USDC = "Hk2o6UGn6Fieb3z6PzfRw6UpCnEZNnfuA78zxB6w2Mdg";

describe("prices", () => {
  it("reads CoinGecko's batch price response by mint", () => {
    const prices = parseSimplePrices({
      data: {
        attributes: {
          token_prices: { [BONK]: "0.0000019758", [SOL]: "61.21", [MEME]: null },
          h24_price_change_percentage: { [BONK]: "11.31" },
          total_reserve_in_usd: { [BONK]: "1232000" },
          market_cap_usd: { [BONK]: "173865514.3" },
        },
      },
    });
    expect(prices.get(BONK)).toEqual({ priceUsd: 0.0000019758, change24h: 11.31, liquidityUsd: 1232000, marketCapUsd: 173865514.3 });
    expect(prices.get(SOL)).toEqual({ priceUsd: 61.21, change24h: null, liquidityUsd: null, marketCapUsd: null });
    expect(prices.has(MEME)).toBe(false);
    expect(parseSimplePrices(null).size).toBe(0);
  });
});

describe("holding flags", () => {
  const price = { priceUsd: 1, change24h: 0, liquidityUsd: 500_000, marketCapUsd: null };

  it("catches copycats of well-known tickers", () => {
    expect(holdingFlags({ mint: FAKE_USDC, symbol: "USDC", mintAuthority: null, freezeAuthority: null, price })).toEqual([{ severity: "danger", label: "Copycat of USDC" }]);
    expect(holdingFlags({ mint: KNOWN_MINTS.USDC, symbol: "USDC", mintAuthority: "a", freezeAuthority: "b", price })).toEqual([]);
  });

  it("flags spam airdrops and skips issuer-controlled assets", () => {
    const spam = holdingFlags({ mint: MEME, symbol: "FREE", name: "SWITCH TO PUMPDEV.IO FREE PUMP.FUN API", mintAuthority: null, freezeAuthority: null, price: null });
    expect(spam.map((f) => f.label)).toEqual(["Spam airdrop: don’t visit its links", "No market price"]);
    expect(holdingFlags({ mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", symbol: "cbBTC", name: "Coinbase Wrapped BTC", mintAuthority: "a", freezeAuthority: "b", price })).toEqual([]);
  });

  it("flags authorities, thin liquidity and missing prices", () => {
    const flags = holdingFlags({ mint: MEME, symbol: "Jesus", mintAuthority: "a", freezeAuthority: "b", price: { ...price, liquidityUsd: 4000 } });
    expect(flags.map((f) => f.label)).toEqual(["Can be frozen", "More can be minted", "Thin liquidity"]);
    expect(holdingFlags({ mint: MEME, symbol: null, mintAuthority: null, freezeAuthority: null, price: null })).toEqual([{ severity: "info", label: "No market price" }]);
  });
});

describe("portfolio summary", () => {
  const h = (symbol: string, valueUsd: number | null, change24h: number | null, danger = false): Holding => ({
    mint: symbol,
    symbol,
    name: null,
    amount: 1,
    priceUsd: valueUsd,
    valueUsd,
    change24h,
    flags: danger ? [{ severity: "danger", label: "Can be frozen" }] : [],
  });

  it("totals value, the dollar move over 24h and risky holdings", () => {
    const s = summarize([h("A", 110, 10), h("B", 50, null, true), h("C", null, null)]);
    expect(s.totalUsd).toBe(160);
    expect(s.change24hUsd).toBeCloseTo(10, 6);
    expect(s).toMatchObject({ risky: 1, count: 3 });
    expect(summarize([h("B", 50, null)]).change24hUsd).toBeNull();
  });

  it("sorts by value with unpriced tokens last", () => {
    expect(sortHoldings([h("Z", null, null), h("A", 5, null), h("B", 50, null), h("Y", null, null)]).map((x) => x.symbol)).toEqual(["B", "A", "Y", "Z"]);
  });
});

describe("whale feed", () => {
  const t = (at: string, kind: "buy" | "sell", token: string, amount: number): Trade =>
    kind === "buy"
      ? { at, tx: `tx${at}`, kind, fromMint: SOL, toMint: token, fromAmount: 1, toAmount: amount, usd: 60 }
      : { at, tx: `tx${at}`, kind, fromMint: token, toMint: SOL, fromAmount: amount, toAmount: 1, usd: 60 };

  it("works out how much of a buy the wallet has already sold", () => {
    const trades = [t("2026-12-01", "buy", MEME, 1000), t("2026-12-02", "sell", MEME, 600), t("2026-12-03", "buy", BONK, 5)];
    expect(soldShare(trades, MEME)).toBe(0.6);
    expect(soldShare(trades, BONK)).toBe(0);
    expect(soldShare([t("2026-12-02", "sell", MEME, 600)], MEME)).toBeNull();
  });

  it("merges wallets newest first and marks sold shares on buys", () => {
    const feed = mergeFeed([
      { wallet: "W1", label: "Whale", trades: [t("2026-12-01T00:00:00Z", "buy", MEME, 1000), t("2026-12-03T00:00:00Z", "sell", MEME, 900)] },
      { wallet: "W2", label: null, trades: [t("2026-12-02T00:00:00Z", "buy", BONK, 5)] },
    ]);
    expect(feed.map((f) => [f.wallet, f.side, f.mint])).toEqual([
      ["W1", "sell", MEME],
      ["W2", "buy", BONK],
      ["W1", "buy", MEME],
    ]);
    expect(feed[2].soldShare).toBe(0.9);
    expect(feed[0].soldShare).toBeNull();
    expect(mergeFeed([{ wallet: "W", label: null, trades: Array.from({ length: 50 }, (_, i) => t(`2026-12-${String((i % 28) + 1).padStart(2, "0")}`, "buy", BONK, 1)) }], 10)).toHaveLength(10);
  });
});

describe("buy profit", () => {
  it("values a past buy in SOL against what was spent", () => {
    const pnl = buyPnl({ sol: 0.5, outAmount: 1_000_000 }, 0.00004, 60)!;
    expect(pnl.valueUsd).toBeCloseTo(40, 6);
    expect(pnl.valueSol).toBeCloseTo(0.6667, 3);
    expect(pnl.pnlSol).toBeCloseTo(0.1667, 3);
    expect(pnl.pnlPct).toBeCloseTo(33.33, 1);
    expect(buyPnl({ sol: 0.5, outAmount: 1 }, null, 60)).toBeNull();
  });
});
