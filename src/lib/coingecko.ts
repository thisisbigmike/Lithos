import "server-only";
import { z } from "zod";
import { coingeckoConfig } from "./config";
import { parseSimplePrices, type Price } from "./dashboard";

// CoinGecko on-chain API client (GeckoTerminal data). Pro and Demo keys use the
// CoinGecko hosts; with no key, token info falls back to the public GeckoTerminal
// API. Wallet and top-holder endpoints need the Analyst plan or above.

const HOSTS = {
  pro: "https://pro-api.coingecko.com/api/v3/onchain",
  demo: "https://api.coingecko.com/api/v3/onchain",
  public: "https://api.geckoterminal.com/api/v2",
} as const;

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

type Query = Record<string, string | number | boolean | undefined>;

async function cgGet(path: string, query: Query = {}, opts: { requiresKey?: boolean } = {}) {
  const { plan, apiKey } = coingeckoConfig();
  if (opts.requiresKey && plan !== "pro") {
    throw new CoinGeckoError("This endpoint needs a CoinGecko Analyst (Pro API) key", 401);
  }
  const url = new URL(HOSTS[plan] + path);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { accept: "application/json" };
  if (plan === "pro") headers["x-cg-pro-api-key"] = apiKey;
  if (plan === "demo") headers["x-cg-demo-api-key"] = apiKey;

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers });
    if (res.ok) return res.json();
    // Rate limited: wait as told, or back off 2s, 4s, 8s. The keyless public API
    // allows about 30 calls a minute, so bursts there need the longer waits.
    const retryAfter = Number(res.headers.get("retry-after") ?? 0);
    if (res.status === 429 && attempt < 3 && retryAfter <= 10) {
      await new Promise((r) => setTimeout(r, (retryAfter || 2 ** (attempt + 1)) * 1000));
      continue;
    }
    throw new CoinGeckoError(`CoinGecko ${path} returned ${res.status}`, res.status);
  }
}

const numericString = z.union([z.string(), z.number()]).transform((v) => Number(v));

const tokenInfoSchema = z.object({
  data: z.object({
    attributes: z.object({
      address: z.string(),
      name: z.string().nullish(),
      symbol: z.string().nullish(),
      decimals: z.number().nullish(),
      image_url: z.string().nullish(),
      websites: z.array(z.string()).nullish(),
      twitter_handle: z.string().nullish(),
      telegram_handle: z.string().nullish(),
      discord_url: z.string().nullish(),
      description: z.string().nullish(),
      gt_score: z.number().nullish(),
      holders: z
        .object({
          count: z.number().nullish(),
          distribution_percentage: z.record(z.string(), numericString).nullish(),
          last_updated: z.string().nullish(),
        })
        .nullish(),
      mint_authority: z.string().nullish(),
      freeze_authority: z.string().nullish(),
      is_honeypot: z.union([z.string(), z.boolean()]).nullish(),
      developer_address: z.string().nullish(),
      developer_holding_percentage: numericString.nullish(),
    }),
  }),
});

export type TokenInfo = z.infer<typeof tokenInfoSchema>["data"]["attributes"];

export async function getTokenInfo(mint: string): Promise<TokenInfo> {
  const json = await cgGet(`/networks/solana/tokens/${mint}/info`);
  return tokenInfoSchema.parse(json).data.attributes;
}

const windowNumbers = z.object({ m5: numericString.nullish(), h1: numericString.nullish(), h6: numericString.nullish(), h24: numericString.nullish() }).partial();

const tokenSchema = z.object({
  data: z.object({
    attributes: z.object({
      name: z.string().nullish(),
      symbol: z.string().nullish(),
      coingecko_coin_id: z.string().nullish(),
      normalized_total_supply: numericString.nullish(),
      price_usd: numericString.nullish(),
      fdv_usd: numericString.nullish(),
      market_cap_usd: numericString.nullish(),
      total_reserve_in_usd: numericString.nullish(),
      volume_usd: windowNumbers.nullish(),
    }),
  }),
});

export type TokenMarket = z.infer<typeof tokenSchema>["data"]["attributes"];

// Price, FDV, market cap, liquidity and volume, aggregated by CoinGecko across the token's pools.
export async function getTokenMarket(mint: string): Promise<TokenMarket> {
  const json = await cgGet(`/networks/solana/tokens/${mint}`);
  return tokenSchema.parse(json).data.attributes;
}

const txWindow = z.object({ buys: z.number().nullish(), sells: z.number().nullish(), buyers: z.number().nullish(), sellers: z.number().nullish() });
const relId = z.object({ data: z.object({ id: z.string() }).nullish() }).nullish();

const poolSchema = z.object({
  attributes: z.object({
    address: z.string(),
    name: z.string().nullish(),
    pool_created_at: z.string().nullish(),
    base_token_price_usd: numericString.nullish(),
    quote_token_price_usd: numericString.nullish(),
    reserve_in_usd: numericString.nullish(),
    price_change_percentage: windowNumbers.nullish(),
    volume_usd: windowNumbers.nullish(),
    transactions: z.object({ h24: txWindow.nullish() }).partial().nullish(),
  }),
  relationships: z
    .object({ base_token: relId, quote_token: relId, dex: relId })
    .partial()
    .nullish(),
});

export type TokenPool = z.infer<typeof poolSchema>;

// The token's pools, busiest first (first page, up to 20).
export async function getTokenPools(mint: string): Promise<TokenPool[]> {
  const json = await cgGet(`/networks/solana/tokens/${mint}/pools`, { page: 1 });
  return z.object({ data: z.array(poolSchema) }).parse(json).data;
}

// Prices for many tokens at once, 30 per request, keyed by mint. Tokens with no
// market are left out.
export async function getTokenPrices(mints: string[]): Promise<Map<string, Price>> {
  const unique = [...new Set(mints)];
  const out = new Map<string, Price>();
  for (let i = 0; i < unique.length; i += 30) {
    const chunk = unique.slice(i, i + 30);
    const json = await cgGet(`/simple/networks/solana/token_price/${chunk.join(",")}`, {
      include_24hr_price_change: true,
      include_total_reserve_in_usd: true,
      include_market_cap: true,
    });
    for (const [k, v] of parseSimplePrices(json)) out.set(k, v);
  }
  return out;
}

const topHoldersSchema = z.object({
  data: z.object({
    attributes: z.object({
      last_updated_at: z.string().nullish(),
      holders: z.array(
        z.object({
          rank: z.number(),
          address: z.string(),
          label: z.string().nullish(),
          amount: z.string(),
          percentage: numericString,
          value: numericString.nullish(),
        }),
      ),
    }),
  }),
});

export type TopHolder = z.infer<typeof topHoldersSchema>["data"]["attributes"]["holders"][number];

// Solana returns at most 40 holders.
export async function getTopHolders(mint: string): Promise<TopHolder[]> {
  const json = await cgGet(`/networks/solana/tokens/${mint}/top_holders`, { holders: 40 }, { requiresKey: true });
  return topHoldersSchema.parse(json).data.attributes.holders;
}

const tradeSchema = z.object({
  attributes: z.object({
    block_timestamp: z.string(),
    tx_hash: z.string(),
    kind: z.string(),
    pool_dex: z.string().nullish(),
    from_token_address: z.string(),
    to_token_address: z.string(),
    from_token_amount: numericString,
    to_token_amount: numericString,
    volume_in_usd: numericString.nullish(),
  }),
});

const transferSchema = z.object({
  attributes: z.object({
    block_timestamp: z.string(),
    tx_hash: z.string(),
    direction: z.enum(["in", "out"]),
    token_address: z.string(),
    amount: numericString.nullish(),
    from_address: z.string(),
    to_address: z.string(),
  }),
});

const page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), meta: z.object({ next_cursor: z.string().nullish() }).nullish() });

export type WalletTrade = z.infer<typeof tradeSchema>["attributes"];
export type WalletTransfer = z.infer<typeof transferSchema>["attributes"];

export type DateWindow = { from: string; to: string };

// Split a lookback period into windows of at most 30 days (CoinGecko's limit).
export function dateWindows(now: Date, days: number): DateWindow[] {
  const windows: DateWindow[] = [];
  const dayMs = 86_400_000;
  for (let end = now.getTime(), left = days; left > 0; left -= 30) {
    const span = Math.min(30, left);
    const start = end - span * dayMs;
    windows.push({ from: isoMinute(new Date(start)), to: isoMinute(new Date(end)) });
    end = start;
  }
  return windows;
}

function isoMinute(d: Date): string {
  return d.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
}

const MAX_PAGES_PER_WINDOW = 5;

async function collect<T extends z.ZodTypeAny>(
  path: string,
  schema: T,
  windows: DateWindow[],
  query: Query,
): Promise<z.infer<T>[]> {
  const out: z.infer<T>[] = [];
  for (const w of windows) {
    let cursor: string | undefined;
    for (let i = 0; i < MAX_PAGES_PER_WINDOW; i++) {
      const json = await cgGet(path, { ...query, ...w, cursor, per_page: 300 }, { requiresKey: true });
      const parsed = page(schema).parse(json);
      out.push(...parsed.data);
      cursor = parsed.meta?.next_cursor ?? undefined;
      if (!cursor) break;
    }
  }
  return out;
}

// A wallet's trades, all tokens when `token` is empty.
export async function getWalletTrades(wallet: string, token: string, windows: DateWindow[]): Promise<WalletTrade[]> {
  const rows = await collect(`/networks/solana/wallets/${wallet}/trades`, tradeSchema, windows, { token: token || undefined });
  return rows.map((r) => r.attributes);
}

export async function getWalletTransfers(wallet: string, token: string, windows: DateWindow[]): Promise<WalletTransfer[]> {
  const rows = await collect(`/networks/solana/wallets/${wallet}/transfers`, transferSchema, windows, { token });
  return rows.map((r) => r.attributes);
}
