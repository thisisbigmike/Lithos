// Pure logic behind the account dashboard: prices, holding risk flags, the
// whale feed and buy profit. The API routes fetch; these functions decide.

import { ISSUER_CONTROLLED, SOL_MINT } from "./swap";

export type Price = { priceUsd: number; change24h: number | null; liquidityUsd: number | null; marketCapUsd: number | null };

export type FlagSeverity = "danger" | "caution" | "info";
export type Flag = { severity: FlagSeverity; label: string };

export type Holding = {
  mint: string;
  symbol: string | null;
  name: string | null;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  change24h: number | null;
  flags: Flag[];
};

// Well-known Solana tokens by ticker. A holding that uses one of these tickers
// from a different mint is a copycat: a common way to fake a balance or a scam airdrop.
export const KNOWN_MINTS: Record<string, string> = {
  SOL: SOL_MINT,
  WSOL: SOL_MINT,
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  PYUSD: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  WIF: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  JTO: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2KQRqQ",
  RAY: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
  PYTH: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
};

const THIN_LIQUIDITY_USD = 10_000;
const SPAM_RE = /https?:|www\.|\.(io|com|net|org|xyz|app|fun|gg|site|online|claim)\b/i;

const num = (v: unknown): number | null => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

// CoinGecko's /onchain/simple/networks/solana/token_price/{addresses} response, by mint.
export function parseSimplePrices(json: unknown): Map<string, Price> {
  const attrs = (json as { data?: { attributes?: Record<string, Record<string, unknown> | undefined> } })?.data?.attributes ?? {};
  const out = new Map<string, Price>();
  for (const [mint, raw] of Object.entries(attrs.token_prices ?? {})) {
    const priceUsd = num(raw);
    if (priceUsd === null) continue;
    out.set(mint, {
      priceUsd,
      change24h: num(attrs.h24_price_change_percentage?.[mint]),
      liquidityUsd: num(attrs.total_reserve_in_usd?.[mint]),
      marketCapUsd: num(attrs.market_cap_usd?.[mint]),
    });
  }
  return out;
}

export function holdingFlags(h: { mint: string; symbol: string | null; name?: string | null; mintAuthority: string | null; freezeAuthority: string | null; price: Price | null }): Flag[] {
  const flags: Flag[] = [];
  const known = h.symbol ? KNOWN_MINTS[h.symbol.trim().toUpperCase()] : undefined;
  if (known && known !== h.mint) flags.push({ severity: "danger", label: `Copycat of ${h.symbol!.toUpperCase()}` });
  // Airdropped spam names a website to lure holders to a wallet drainer.
  if (SPAM_RE.test(`${h.name ?? ""} ${h.symbol ?? ""}`)) flags.push({ severity: "danger", label: "Spam airdrop: don’t visit its links" });
  const stable = ISSUER_CONTROLLED.has(h.mint);
  if (h.freezeAuthority && !stable) flags.push({ severity: "danger", label: "Can be frozen" });
  if (h.mintAuthority && !stable && h.mint !== SOL_MINT) flags.push({ severity: "danger", label: "More can be minted" });
  if (!h.price) flags.push({ severity: "info", label: "No market price" });
  else if (h.price.liquidityUsd !== null && h.price.liquidityUsd < THIN_LIQUIDITY_USD) flags.push({ severity: "caution", label: "Thin liquidity" });
  return flags;
}

export type PortfolioSummary = { totalUsd: number; change24hUsd: number | null; risky: number; count: number };

// Totals over priced holdings; the 24h change is in dollars, from each holding's own move.
export function summarize(holdings: Holding[]): PortfolioSummary {
  let total = 0;
  let change = 0;
  let anyChange = false;
  for (const h of holdings) {
    if (h.valueUsd === null) continue;
    total += h.valueUsd;
    if (h.change24h !== null) {
      // value now = value before × (1 + pct); the dollar move is the difference.
      change += h.valueUsd - h.valueUsd / (1 + h.change24h / 100);
      anyChange = true;
    }
  }
  return {
    totalUsd: total,
    change24hUsd: anyChange ? change : null,
    risky: holdings.filter((h) => h.flags.some((f) => f.severity === "danger")).length,
    count: holdings.length,
  };
}

// Most valuable first; unpriced tokens last, alphabetically.
export function sortHoldings(holdings: Holding[]): Holding[] {
  return [...holdings].sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1) || (a.symbol ?? a.mint).localeCompare(b.symbol ?? b.mint));
}

export type Trade = {
  at: string;
  tx: string;
  kind: string;
  fromMint: string;
  toMint: string;
  fromAmount: number;
  toAmount: number;
  usd: number | null;
};

export type FeedItem = {
  wallet: string;
  label: string | null;
  side: "buy" | "sell";
  mint: string;
  amount: number;
  usd: number | null;
  at: string;
  tx: string;
  // Share of what this wallet bought of the token in the period that it has since sold.
  soldShare: number | null;
};

// The token a trade is about: what was bought, or what was sold.
function tradeToken(t: Trade): { side: "buy" | "sell"; mint: string; amount: number } {
  return t.kind === "sell" ? { side: "sell", mint: t.fromMint, amount: t.fromAmount } : { side: "buy", mint: t.toMint, amount: t.toAmount };
}

export function soldShare(trades: Trade[], mint: string): number | null {
  let bought = 0;
  let sold = 0;
  for (const t of trades) {
    const x = tradeToken(t);
    if (x.mint !== mint) continue;
    if (x.side === "buy") bought += x.amount;
    else sold += x.amount;
  }
  return bought > 0 ? Math.min(sold / bought, 1) : null;
}

// Latest trades across followed wallets, newest first.
export function mergeFeed(wallets: { wallet: string; label: string | null; trades: Trade[] }[], limit = 40): FeedItem[] {
  const items: FeedItem[] = [];
  for (const w of wallets) {
    for (const t of w.trades) {
      const x = tradeToken(t);
      items.push({ wallet: w.wallet, label: w.label, side: x.side, mint: x.mint, amount: x.amount, usd: t.usd, at: t.at, tx: t.tx, soldShare: x.side === "buy" ? soldShare(w.trades, x.mint) : null });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export type BuyPnl = { valueUsd: number; valueSol: number; pnlSol: number; pnlPct: number };

// What a past buy is worth now, in SOL terms so it compares with what was spent.
export function buyPnl(buy: { sol: number; outAmount: number }, priceUsd: number | null, solPriceUsd: number | null): BuyPnl | null {
  if (priceUsd === null || !solPriceUsd || buy.sol <= 0) return null;
  const valueUsd = buy.outAmount * priceUsd;
  const valueSol = valueUsd / solPriceUsd;
  return { valueUsd, valueSol, pnlSol: valueSol - buy.sol, pnlPct: ((valueSol - buy.sol) / buy.sol) * 100 };
}
