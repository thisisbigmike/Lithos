import type { TokenInfo, TokenMarket, TokenPool } from "./coingecko";
import { BRAND } from "./brand";
import { compact, percent, usd } from "./format";
import type { AssetInfo } from "./helius";

// The market half of the report: what the token trades at, and whether the
// numbers agree across CoinGecko's token data, its pool data and the chain.
// Pure functions, so every rule can be tested without network access.

export type PoolSummary = {
  address: string;
  name: string;
  dex: string | null;
  createdAt: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  trades24h: number | null;
  traders24h: number | null;
  // Whether the other side of the pool is SOL, USDC or USDT.
  majorPair: boolean;
};

export type MarketData = {
  priceUsd: number | null;
  priceChange24h: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  trades24h: number | null;
  traders24h: number | null;
  launchedAt: string | null;
  coingeckoCoinId: string | null;
  pools: PoolSummary[];
};

export type CheckStatus = "match" | "mismatch" | "one-source" | "missing";

export type CrossCheck = {
  id: "price" | "supply" | "holders" | "marketCap" | "mintAuthority" | "freezeAuthority" | "identity";
  label: string;
  status: CheckStatus;
  values: { source: string; value: string }[];
  detail: string;
};

export type Severity = "danger" | "caution" | "info";

export type Warning = { severity: Severity; title: string; detail: string; source: string };

export type Confidence = { score: number | null; label: "High" | "Medium" | "Low" | "Not enough data"; compared: number; mismatches: number };

const POOLS_SHOWN = 5;
// Pools thinner than this, or than 2% of all pool liquidity, are skipped when
// comparing prices: small pools paired with other long-tail tokens drift far off the market.
const MIN_POOL_LIQUIDITY = 1_000;
const MIN_POOL_SHARE = 0.02;
// Only pools against SOL or a dollar stablecoin give a trustworthy USD price; a
// pool against another memecoin inherits that token's price noise.
const MAJORS = new Set([
  "So11111111111111111111111111111111111111112", // SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const relDiff = (a: number, b: number) => (Math.max(a, b) === 0 ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));

function poolSummary(pool: TokenPool, mint: string): PoolSummary {
  const a = pool.attributes;
  const rel = pool.relationships;
  const isBase = rel?.base_token?.data?.id === `solana_${mint}`;
  const isQuote = rel?.quote_token?.data?.id === `solana_${mint}`;
  const other = (isBase ? rel?.quote_token : rel?.base_token)?.data?.id?.replace(/^solana_/, "") ?? null;
  const tx = a.transactions?.h24;
  const trades = tx ? (tx.buys ?? 0) + (tx.sells ?? 0) : null;
  // Buyers and sellers overlap, so their sum is an upper bound on unique traders.
  const traders = tx ? (tx.buyers ?? 0) + (tx.sellers ?? 0) : null;
  return {
    address: a.address,
    name: a.name ?? a.address,
    dex: rel?.dex?.data?.id ?? null,
    createdAt: a.pool_created_at ?? null,
    priceUsd: num(isBase ? a.base_token_price_usd : isQuote ? a.quote_token_price_usd : null),
    liquidityUsd: num(a.reserve_in_usd),
    volume24h: num(a.volume_usd?.h24),
    trades24h: trades,
    traders24h: traders,
    majorPair: other !== null && MAJORS.has(other),
  };
}

export function summarizeMarket(mint: string, token: TokenMarket | null, pools: TokenPool[] | null): MarketData | null {
  if (!token && !pools) return null;
  const all = (pools ?? []).map((p) => poolSummary(p, mint));
  const sum = (pick: (p: PoolSummary) => number | null) => (all.length ? all.reduce((s, p) => s + (pick(p) ?? 0), 0) : null);
  const launched = all.map((p) => p.createdAt).filter((d): d is string => !!d).sort()[0] ?? null;
  const biggest = [...all].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))[0];
  const change = biggest && pools ? num(pools.find((p) => p.attributes.address === biggest.address)?.attributes.price_change_percentage?.h24) : null;
  return {
    priceUsd: num(token?.price_usd) ?? biggest?.priceUsd ?? null,
    priceChange24h: change,
    fdvUsd: num(token?.fdv_usd),
    marketCapUsd: num(token?.market_cap_usd),
    liquidityUsd: num(token?.total_reserve_in_usd) ?? sum((p) => p.liquidityUsd),
    volume24h: num(token?.volume_usd?.h24) ?? sum((p) => p.volume24h),
    trades24h: sum((p) => p.trades24h),
    traders24h: sum((p) => p.traders24h),
    launchedAt: launched,
    coingeckoCoinId: token?.coingecko_coin_id ?? null,
    pools: [...all].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0)).slice(0, POOLS_SHOWN),
  };
}

export type CheckInput = {
  mint: string;
  token: TokenMarket | null;
  pools: TokenPool[] | null;
  info: TokenInfo | null;
  asset: AssetInfo | null;
  // Supply from the chain in whole tokens.
  supply: number | null;
  snapshot: { holderCount: number; truncated: boolean } | null;
};

const CG = "CoinGecko";
const CG_POOLS = "CoinGecko pools";
const CHAIN = "On-chain";

const price = (n: number) => (n >= 1 ? usd(n) : `$${n.toPrecision(3)}`);
const tokens = (n: number) => compact(n);

// Compares two numbers that should agree within `tolerance` (a fraction).
function compare(id: CrossCheck["id"], label: string, a: { source: string; value: number | null }, b: { source: string; value: number | null }, tolerance: number, show: (n: number) => string, explain: { match: string; mismatch: (diff: number) => string }): CrossCheck {
  const values = [a, b].filter((x) => x.value !== null).map((x) => ({ source: x.source, value: show(x.value!) }));
  if (a.value === null && b.value === null) return { id, label, status: "missing", values, detail: "Neither place told us this." };
  if (a.value === null || b.value === null) return { id, label, status: "one-source", values, detail: `Only ${(a.value ?? null) !== null ? a.source : b.source} told us this, so we can’t double-check it.` };
  const diff = relDiff(a.value, b.value);
  return diff <= tolerance ? { id, label, status: "match", values, detail: explain.match } : { id, label, status: "mismatch", values, detail: explain.mismatch(diff) };
}

// CoinGecko reports authorities as "yes"/"no"; the chain gives an address or nothing.
function authority(id: "mintAuthority" | "freezeAuthority", label: string, cg: string | null | undefined, chain: string | null | undefined, hasChain: boolean): CrossCheck {
  const cgOn = cg === "yes" ? true : cg === "no" ? false : null;
  const chainOn = hasChain ? !!chain : null;
  const show = (on: boolean) => (on ? "On" : "Off");
  const values = [
    ...(cgOn !== null ? [{ source: CG, value: show(cgOn) }] : []),
    ...(chainOn !== null ? [{ source: CHAIN, value: show(chainOn) }] : []),
  ];
  if (cgOn === null && chainOn === null) return { id, label, status: "missing", values, detail: "Neither place told us this." };
  if (cgOn === null || chainOn === null) return { id, label, status: "one-source", values, detail: "Only one place told us this, so we can’t double-check it." };
  return cgOn === chainOn
    ? { id, label, status: "match", values, detail: "CoinGecko and the blockchain say the same thing." }
    : { id, label, status: "mismatch", values, detail: "CoinGecko hasn’t caught up with the blockchain. Trust the blockchain’s answer." };
}

export function crossChecks({ mint, token, pools, info, asset, supply, snapshot }: CheckInput): CrossCheck[] {
  const summaries = (pools ?? []).map((p) => poolSummary(p, mint));
  const totalPoolLiquidity = summaries.reduce((s, p) => s + (p.liquidityUsd ?? 0), 0);
  const minLiquidity = Math.max(MIN_POOL_LIQUIDITY, totalPoolLiquidity * MIN_POOL_SHARE);
  const priced = summaries.filter((p) => p.majorPair && p.priceUsd !== null && (p.liquidityUsd ?? 0) >= minLiquidity);
  const cgPrice = num(token?.price_usd);
  const worst = cgPrice === null ? priced[0] : [...priced].sort((a, b) => relDiff(b.priceUsd!, cgPrice) - relDiff(a.priceUsd!, cgPrice))[0];
  const priceCheck = compare(
    "price",
    "Price",
    { source: CG, value: cgPrice },
    { source: worst ? `${CG_POOLS} (${worst.name})` : CG_POOLS, value: worst?.priceUsd ?? null },
    0.05,
    price,
    { match: `Every SOL, USDC or USDT pool with over ${usd(Math.round(minLiquidity))} of liquidity trades within 5% of CoinGecko's price.`, mismatch: (d) => `One pool trades ${percent(d * 100, 1)} away from CoinGecko's price. Thin or stale pools can show a misleading price.` },
  );

  const supplyCheck = compare(
    "supply",
    "Total supply",
    { source: CG, value: num(token?.normalized_total_supply) },
    { source: CHAIN, value: supply },
    0.001,
    tokens,
    { match: "CoinGecko's supply matches the chain.", mismatch: () => "CoinGecko's supply differs from the chain, often after a burn or mint. Market cap and FDV built on it are off too." },
  );

  const holderCheck =
    snapshot?.truncated === true
      ? { id: "holders" as const, label: "Holders", status: "one-source" as const, values: [...(info?.holders?.count ? [{ source: CG, value: info.holders.count.toLocaleString("en-US") }] : [])], detail: "This token has too many owners to count them all, so we can’t double-check." }
      : compare(
          "holders",
          "Holders",
          { source: CG, value: num(info?.holders?.count) },
          { source: `${CHAIN} snapshot`, value: snapshot?.holderCount ?? null },
          0.1,
          (n) => n.toLocaleString("en-US"),
          { match: "CoinGecko's holder count matches a fresh on-chain count.", mismatch: () => "CoinGecko's holder count is out of date or counts holders differently from the chain." },
        );

  const cgPriceOrPool = cgPrice ?? priced[0]?.priceUsd ?? null;
  const computedCap = cgPriceOrPool !== null && supply !== null ? cgPriceOrPool * supply : null;
  const capCheck: CrossCheck =
    num(token?.market_cap_usd) === null
      ? {
          id: "marketCap",
          label: "Market cap",
          status: "one-source",
          values: computedCap !== null ? [{ source: `${CHAIN} supply × price`, value: usd(Math.round(computedCap)) }] : [],
          detail: "CoinGecko doesn’t know how many tokens are really out there, so it only shows what they’d be worth if every token existed (FDV). Sites that show a market cap are guessing.",
        }
      : compare(
          "marketCap",
          "Market cap",
          { source: CG, value: num(token?.market_cap_usd) },
          { source: `${CHAIN} supply × price`, value: computedCap },
          0.1,
          (n) => usd(Math.round(n)),
          { match: "CoinGecko's market cap matches supply times price.", mismatch: () => "CoinGecko's market cap uses a circulating supply smaller than the total, or a different price." },
        );

  const cgName = (token?.symbol ?? info?.symbol ?? "").trim();
  const chainName = (asset?.symbol ?? "").trim();
  const identityCheck: CrossCheck =
    !cgName || !chainName
      ? { id: "identity", label: "Ticker", status: cgName || chainName ? "one-source" : "missing", values: [...(cgName ? [{ source: CG, value: cgName }] : []), ...(chainName ? [{ source: CHAIN, value: chainName }] : [])], detail: "Only one place told us its short name." }
      : cgName.toLowerCase() === chainName.toLowerCase()
        ? { id: "identity", label: "Ticker", status: "match", values: [{ source: CG, value: cgName }, { source: CHAIN, value: chainName }], detail: "Its short name on CoinGecko matches the one saved on the blockchain." }
        : { id: "identity", label: "Ticker", status: "mismatch", values: [{ source: CG, value: cgName }, { source: CHAIN, value: chainName || "(none)" }], detail: "Its short name on CoinGecko is different from the one on the blockchain. Someone may have changed it." };

  return [
    priceCheck,
    supplyCheck,
    holderCheck,
    capCheck,
    authority("mintAuthority", "Mint authority", info?.mint_authority, asset?.mintAuthority, !!asset),
    authority("freezeAuthority", "Freeze authority", info?.freeze_authority, asset?.freezeAuthority, !!asset),
    identityCheck,
  ];
}

// Share of compared checks that agree. Authority checks count double: a wrong
// "mint authority off" hides the biggest risk a token can carry.
export function confidenceFor(checks: CrossCheck[]): Confidence {
  const weight = (c: CrossCheck) => (c.id === "mintAuthority" || c.id === "freezeAuthority" ? 2 : 1);
  const compared = checks.filter((c) => c.status === "match" || c.status === "mismatch");
  const mismatches = compared.filter((c) => c.status === "mismatch").length;
  if (compared.length < 3) return { score: null, label: "Not enough data", compared: compared.length, mismatches };
  const total = compared.reduce((s, c) => s + weight(c), 0);
  const agree = compared.filter((c) => c.status === "match").reduce((s, c) => s + weight(c), 0);
  const score = Math.round((agree / total) * 100);
  return { score, label: score >= 85 ? "High" : score >= 60 ? "Medium" : "Low", compared: compared.length, mismatches };
}

export type WarningInput = {
  market: MarketData | null;
  checks: CrossCheck[];
  developerHoldingPct: number | null;
  developerSold: boolean;
  metadataMutable: boolean | null;
  // Top holders from the snapshot; labeled ones (pools, exchanges) are left out of concentration.
  topHolders: { pct: number | null; label: string | null }[] | null;
  now: Date;
};

const SEVERITY_ORDER: Severity[] = ["danger", "caution", "info"];

export function warningsFor({ market, checks, developerHoldingPct, developerSold, metadataMutable, topHolders, now }: WarningInput): Warning[] {
  const out: Warning[] = [];
  const on = (id: CrossCheck["id"]) => checks.find((c) => c.id === id)?.values.some((v) => v.value === "On") ?? false;
  if (on("mintAuthority")) out.push({ severity: "danger", title: "Someone can still make more tokens", detail: "If they make more, each token you own is worth less.", source: "On-chain · CoinGecko" });
  if (on("freezeAuthority")) out.push({ severity: "danger", title: "Your tokens can be frozen", detail: "Someone can lock wallets so they can’t sell.", source: "On-chain · CoinGecko" });

  const liq = market?.liquidityUsd ?? null;
  if (liq !== null && liq < 10_000) out.push({ severity: "danger", title: `Very little money in its pools (${usd(Math.round(liq))})`, detail: "Selling even a little can push the price down, and you may get less than the price shown.", source: "CoinGecko API" });

  if (developerHoldingPct !== null && developerHoldingPct >= 10) out.push({ severity: "danger", title: `The creator owns ${percent(developerHoldingPct, 1)} of all tokens`, detail: "If they sell it all at once, the price could crash.", source: "CoinGecko API" });

  const vol = market?.volume24h ?? null;
  if (vol !== null && liq !== null && liq > 0 && vol / liq >= 10) {
    out.push({ severity: "caution", title: `Today’s trading is ${Math.round(vol / liq)}× the money in its pools`, detail: "That much trading usually comes from robots buying and selling to themselves, not real buyers.", source: "CoinGecko API" });
  }
  const traders = market?.traders24h ?? null;
  if (vol !== null && traders !== null && vol >= 20_000 && traders < 25) {
    out.push({ severity: "caution", title: `${usd(Math.round(vol))} of trading came from ${traders} wallets or fewer`, detail: "When a few wallets do most of the trading, it’s often fake.", source: "CoinGecko API" });
  }

  const concentrated = topHolders ? topHolders.filter((h) => !h.label).reduce((s, h) => s + (h.pct ?? 0), 0) : null;
  if (concentrated !== null && concentrated >= 40) out.push({ severity: "caution", title: `The biggest wallets own ${percent(concentrated, 1)}`, detail: "The largest owners (not counting pools and exchanges) have a big share. If they sell, the price drops.", source: "Holder snapshot" });

  if (market?.launchedAt) {
    const hours = (now.getTime() - Date.parse(market.launchedAt)) / 3_600_000;
    if (hours < 24) out.push({ severity: "caution", title: "Started trading less than a day ago", detail: "Brand-new tokens jump up and down a lot.", source: "CoinGecko API" });
  }
  if (developerSold) out.push({ severity: "caution", title: "The creator has been selling", detail: "The wallet that made the token sold some of it recently. See “Is the creator still around?”.", source: "CoinGecko API" });
  if (metadataMutable === true) out.push({ severity: "info", title: "Its name and picture can still be changed", detail: "Someone can still change the token’s name, picture and links.", source: "On-chain" });

  const mismatched = checks.filter((c) => c.status === "mismatch");
  if (mismatched.length) out.push({ severity: "info", title: `Sources disagree on ${plainList(mismatched.map((c) => c.label.toLowerCase()))}`, detail: "Prices on other sites might be wrong for this token. See “Can you trust these numbers?”.", source: BRAND.name });

  return out.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
}

function plainList(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
