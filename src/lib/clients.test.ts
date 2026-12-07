import { afterEach, describe, expect, it, vi } from "vitest";
import { dateWindows, getTokenInfo } from "./coingecko";
import { parseJsonWithBigInts } from "./helius";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("dateWindows", () => {
  it("splits the lookback into windows of at most 30 days", () => {
    const windows = dateWindows(new Date("2026-12-03T12:00:00Z"), 70);
    expect(windows).toEqual([
      { from: "2026-11-03T12:00", to: "2026-12-03T12:00" },
      { from: "2026-10-04T12:00", to: "2026-11-03T12:00" },
      { from: "2026-09-24T12:00", to: "2026-10-04T12:00" },
    ]);
  });
});

describe("getTokenInfo", () => {
  const body = {
    data: {
      attributes: {
        address: "8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump",
        name: "Wojak",
        symbol: "WOJAK",
        decimals: 6,
        holders: { count: 19901, distribution_percentage: { top_10: "32.9547" }, last_updated: "2026-09-29T03:08:40Z" },
        mint_authority: "no",
        freeze_authority: "no",
        developer_address: "J3k4T9XHhhAGrZ64ukcya19FApC8jf8xaTWwYJfjTR4p",
        developer_holding_percentage: "10.72",
      },
    },
  };

  it("uses the Pro host and key header, and parses numeric strings", async () => {
    vi.stubEnv("COINGECKO_API_KEY", "test-key");
    const fetchMock = vi.fn(async () => Response.json(body));
    vi.stubGlobal("fetch", fetchMock);
    const info = await getTokenInfo("8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe(
      "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump/info",
    );
    expect((init.headers as Record<string, string>)["x-cg-pro-api-key"]).toBe("test-key");
    expect(info.developer_holding_percentage).toBe(10.72);
    expect(info.holders?.distribution_percentage?.top_10).toBe(32.9547);
  });

  it("falls back to the public GeckoTerminal API without a key", async () => {
    vi.stubEnv("COINGECKO_API_KEY", "");
    const fetchMock = vi.fn(async () => Response.json(body));
    vi.stubGlobal("fetch", fetchMock);
    await getTokenInfo("8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump");
    const [url] = fetchMock.mock.calls[0] as unknown as [URL];
    expect(url.origin).toBe("https://api.geckoterminal.com");
  });
});

describe("parseJsonWithBigInts", () => {
  it("keeps raw token amounts exact", () => {
    const parsed = parseJsonWithBigInts('{"result":{"token_accounts":[{"owner":"A","amount":12345678901234567890}]}}') as {
      result: { token_accounts: { amount: bigint }[] };
    };
    expect(parsed.result.token_accounts[0].amount).toBe(12345678901234567890n);
  });
});
