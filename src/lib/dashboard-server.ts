import "server-only";
import type { BuyRecord, Follow, WatchItem } from "./account/model";
import * as cg from "./coingecko";
import { coingeckoConfig, heliusApiKey } from "./config";
import { buyPnl, holdingFlags, mergeFeed, sortHoldings, summarize, type BuyPnl, type FeedItem, type Flag, type Holding, type Price, type Trade } from "./dashboard";
import * as helius from "./helius";
import { formatUnits } from "./snapshot";
import { SOL_MINT } from "./swap";

// Data fetching for the account dashboard. Results are cached per key for a
// minute, so switching tabs or reloading doesn't spend API credits again.

const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

export class DashboardError extends Error {}

function needHelius() {
  if (!heliusApiKey()) throw new DashboardError("Holdings need a Helius API key on the server.");
}

export type Portfolio = { holdings: Holding[]; summary: ReturnType<typeof summarize> };

export function getPortfolio(wallet: string): Promise<Portfolio> {
  return cached(`portfolio:${wallet}`, async () => {
    needHelius();
    const { lamports, tokens } = await helius.getWalletHoldings(wallet);
    const prices = await cg.getTokenPrices([SOL_MINT, ...tokens.map((t) => t.mint)]);
    const sol = prices.get(SOL_MINT) ?? null;
    const solAmount = Number(lamports) / 1e9;
    const holdings: Holding[] = [
      ...(solAmount > 0
        ? [{ mint: SOL_MINT, symbol: "SOL", name: "Solana", amount: solAmount, priceUsd: sol?.priceUsd ?? null, valueUsd: sol ? solAmount * sol.priceUsd : null, change24h: sol?.change24h ?? null, flags: [] }]
        : []),
      ...tokens
        .filter((t) => t.mint !== SOL_MINT)
        .map((t) => {
          const price = prices.get(t.mint) ?? null;
          const amount = Number(formatUnits(t.rawBalance, t.decimals));
          return {
            mint: t.mint,
            symbol: t.symbol,
            name: t.name,
            amount,
            priceUsd: price?.priceUsd ?? null,
            valueUsd: price ? amount * price.priceUsd : null,
            change24h: price?.change24h ?? null,
            flags: holdingFlags({ mint: t.mint, symbol: t.symbol, name: t.name, mintAuthority: t.mintAuthority, freezeAuthority: t.freezeAuthority, price }),
          };
        }),
    ];
    const sorted = sortHoldings(holdings);
    return { holdings: sorted, summary: summarize(sorted) };
  });
}

export type WatchRow = WatchItem & { price: Price | null };

export async function getWatchPrices(items: WatchItem[]): Promise<WatchRow[]> {
  if (items.length === 0) return [];
  const prices = await cached(`prices:${items.map((i) => i.mint).sort().join(",")}`, () => cg.getTokenPrices(items.map((i) => i.mint)));
  return items.map((i) => ({ ...i, price: prices.get(i.mint) ?? null }));
}

export type FeedRow = FeedItem & { symbol: string | null; name: string | null; flags: Flag[] };

const FEED_WALLETS = 10;
const FEED_DAYS = 7;
const TRADES_PER_WALLET = 15;
// Quote tokens: a trade's "token" is the other side.
const QUOTES = new Set([SOL_MINT, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);

export function getFeed(accountId: string, follows: Follow[]): Promise<FeedRow[]> {
  const watched = follows.slice(0, FEED_WALLETS);
  return cached(`feed:${accountId}:${watched.map((f) => f.wallet).join(",")}`, async () => {
    if (watched.length === 0) return [];
    if (coingeckoConfig().plan !== "pro") throw new DashboardError("The whale feed needs a CoinGecko Analyst key on the server.");
    const windows = cg.dateWindows(new Date(), FEED_DAYS);
    const perWallet = await Promise.all(
      watched.map(async (f) => {
        const raw = await cg.getWalletTrades(f.wallet, "", windows).catch(() => []);
        const trades: Trade[] = raw
          .map((t) => ({ at: t.block_timestamp, tx: t.tx_hash, kind: t.kind, fromMint: t.from_token_address, toMint: t.to_token_address, fromAmount: t.from_token_amount, toAmount: t.to_token_amount, usd: t.volume_in_usd ?? null }))
          // Skip swaps between quote tokens (SOL to USDC and back): they aren't token picks.
          .filter((t) => !(QUOTES.has(t.fromMint) && QUOTES.has(t.toMint)))
          .sort((a, b) => b.at.localeCompare(a.at))
          .slice(0, TRADES_PER_WALLET);
        return { wallet: f.wallet, label: f.label, trades };
      }),
    );
    const feed = mergeFeed(perWallet);
    const mints = [...new Set(feed.map((f) => f.mint))];
    const [info, prices] = await Promise.all([heliusApiKey() ? helius.getTokenBatch(mints) : Promise.resolve(new Map<string, helius.WalletToken>()), cg.getTokenPrices(mints)]);
    return feed.map((f) => {
      const t = info.get(f.mint);
      return {
        ...f,
        symbol: t?.symbol ?? null,
        name: t?.name ?? null,
        flags: holdingFlags({ mint: f.mint, symbol: t?.symbol ?? null, name: t?.name ?? null, mintAuthority: t?.mintAuthority ?? null, freezeAuthority: t?.freezeAuthority ?? null, price: prices.get(f.mint) ?? null }),
      };
    });
  });
}

export type BuyRow = BuyRecord & { pnl: BuyPnl | null };

export async function getBuysWithPnl(buys: BuyRecord[]): Promise<BuyRow[]> {
  if (buys.length === 0) return [];
  const prices = await cg.getTokenPrices([SOL_MINT, ...buys.map((b) => b.mint)]);
  const sol = prices.get(SOL_MINT)?.priceUsd ?? null;
  return buys.map((b) => ({ ...b, pnl: buyPnl(b, prices.get(b.mint)?.priceUsd ?? null, sol) }));
}
