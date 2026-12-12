import { describe, expect, it } from "vitest";
import type { TokenInfo, WalletTrade } from "./coingecko";
import { buildEvidenceReport, type EvidenceSources } from "./evidence";

const MINT = "8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump";
const DEV = "J3k4T9XHhhAGrZ64ukcya19FApC8jf8xaTWwYJfjTR4p";
const NOW = new Date("2026-12-03T12:00:00Z");
const DAY = 86_400_000;

function tokenInfo(overrides: Partial<TokenInfo> = {}): TokenInfo {
  return {
    address: MINT,
    name: "Wojak",
    symbol: "WOJAK",
    decimals: 6,
    mint_authority: "no",
    freeze_authority: "no",
    developer_address: DEV,
    developer_holding_percentage: 0,
    holders: { count: 3, distribution_percentage: { top_10: 100 }, last_updated: null },
    ...overrides,
  };
}

const sell: WalletTrade = {
  block_timestamp: "2026-09-20T10:00:00Z",
  tx_hash: "sig1",
  kind: "sell",
  pool_dex: "pumpswap",
  from_token_address: MINT,
  to_token_address: "So11111111111111111111111111111111111111112",
  from_token_amount: 1_000_000,
  to_token_amount: 10,
  volume_in_usd: 1500,
};

function sources(overrides: Partial<EvidenceSources> = {}): EvidenceSources {
  return {
    now: () => NOW,
    lookbackDays: 90,
    dateWindows: () => [{ from: "a", to: "b" }],
    getTokenInfo: async () => tokenInfo(),
    getLastActivity: async () => ({ at: new Date(NOW.getTime() - 45 * DAY), signature: "lastSig" }),
    getAsset: async () => ({
      name: "Wojak",
      symbol: "WOJAK",
      mutable: false,
      updateAuthorities: [],
      supply: 1_000n,
      decimals: 0,
      mintAuthority: null,
      freezeAuthority: null,
    }),
    getTokenAccounts: async () => ({
      accounts: [
        { owner: "Pool", amount: 600n },
        { owner: "Alice", amount: 400n },
      ],
      truncated: false,
    }),
    getWalletTrades: async () => [sell],
    getWalletTransfers: async () => [],
    ...overrides,
  };
}

describe("buildEvidenceReport", () => {
  it("reports strong evidence when the developer sold out and went quiet", async () => {
    const report = await buildEvidenceReport(MINT, sources());
    expect(report.verdict).toBe("strong");
    expect(report.developer?.daysInactive).toBe(45);
    expect(report.developer?.snapshotHoldingPct).toBe(0);
    expect(report.developer?.holdingNow).toBe(0);
    expect(report.developer?.soldUsd).toBe(1500);
    expect(report.supply).toBe(1000);
    expect(report.signals.map((s) => s.level)).toEqual(["strong", "strong", "supports", "supports"]);
    expect(report.signals[0]).toMatchObject({
      source: "CoinGecko API · Holder snapshot",
      link: { label: "Wallet J3k4…TR4p", href: `https://solscan.io/account/${DEV}` },
    });
    expect(report.signals[1].link?.href).toBe("https://solscan.io/tx/lastSig");
    expect(report.snapshot?.holderCount).toBe(2);
    expect(report.snapshot?.top[0]).toMatchObject({ owner: "Pool", pct: 60 });
    expect(report.missing).toEqual([{ section: "topHolders", reason: "A CoinGecko Analyst key adds holder labels" }]);
  });

  it("flags recent developer activity and metadata control as mixed evidence", async () => {
    const report = await buildEvidenceReport(
      MINT,
      sources({
        getLastActivity: async () => ({ at: new Date(NOW.getTime() - 2 * DAY), signature: "recent" }),
        getAsset: async () => ({
          name: null,
          symbol: null,
          mutable: true,
          updateAuthorities: [DEV],
          supply: 1_000n,
          decimals: 0,
          mintAuthority: null,
          freezeAuthority: null,
        }),
      }),
    );
    expect(report.verdict).toBe("against");
    expect(report.signals.filter((s) => s.level === "against").map((s) => s.title)).toEqual([
      "The creator’s wallet was active 2 days ago",
      "The creator can still change its name and picture",
    ]);
  });

  it("is insufficient when CoinGecko has no developer address", async () => {
    const report = await buildEvidenceReport(MINT, sources({ getTokenInfo: async () => tokenInfo({ developer_address: null }) }));
    expect(report.developer).toBeNull();
    expect(report.verdict).toBe("check");
  });

  it("drops transfers that belong to a trade and records balance changes for the timeline", async () => {
    const report = await buildEvidenceReport(
      MINT,
      sources({
        getWalletTransfers: async () => [
          { block_timestamp: sell.block_timestamp, tx_hash: "sig1", direction: "out", token_address: MINT, amount: 1_000_000, from_address: DEV, to_address: "Pool" },
          { block_timestamp: "2026-10-01T00:00:00Z", tx_hash: "sig2", direction: "out", token_address: MINT, amount: 250, from_address: DEV, to_address: "Friend" },
        ],
      }),
    );
    expect(report.developer?.transfersOut).toEqual([{ at: "2026-10-01T00:00:00Z", tx: "sig2", amount: 250, to: "Friend" }]);
    expect(report.developer?.events).toEqual([
      { at: sell.block_timestamp, delta: -1_000_000, kind: "sale" },
      { at: "2026-10-01T00:00:00Z", delta: -250, kind: "transfer-out" },
    ]);
    expect(report.signals.find((s) => s.level === "check")?.title).toBe("The creator sent tokens to 1 other wallet");
  });

  it("reports each build step's final state", async () => {
    const steps = new Map<string, string>();
    await buildEvidenceReport(MINT, sources({ getAsset: undefined, onStep: (step, state) => steps.set(step, state) }));
    expect(Object.fromEntries(steps)).toEqual({
      token: "done",
      market: "skipped",
      developer: "done",
      history: "done",
      activity: "done",
      control: "skipped",
      snapshot: "done",
    });
  });

  it("does not assume a 0% holding when the snapshot is truncated", async () => {
    const report = await buildEvidenceReport(
      MINT,
      sources({
        getTokenInfo: async () => tokenInfo({ developer_holding_percentage: null }),
        getTokenAccounts: async () => ({ accounts: [{ owner: "Pool", amount: 600n }], truncated: true }),
      }),
    );
    expect(report.developer?.snapshotHoldingPct).toBeNull();
    expect(report.signals.some((s) => s.title.includes("owns 0% of it"))).toBe(false);
  });

  it("lists sources that are not configured and records failures", async () => {
    const report = await buildEvidenceReport(
      MINT,
      sources({
        getAsset: undefined,
        getTokenAccounts: undefined,
        getWalletTrades: undefined,
        getWalletTransfers: undefined,
        getLastActivity: async () => {
          throw new Error("RPC down");
        },
      }),
    );
    expect(report.missing.map((m) => m.section)).toEqual(["metadata", "snapshot", "topHolders", "developerTrades", "developerTransfers"]);
    expect(report.errors).toEqual([{ section: "developerActivity", message: "RPC down" }]);
    expect(report.developer?.walletHistoryChecked).toBe(false);
  });
});
