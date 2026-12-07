import type { DateWindow, TokenInfo, TokenMarket, TokenPool, TopHolder, WalletTrade, WalletTransfer } from "./coingecko";
import { solscanUrl } from "./explorer";
import { formatDate, plural, shortAddress, usd } from "./format";
import type { AssetInfo, MintAccount, TokenAccount } from "./helius";
import { countLevels, type Level, type Verdict } from "./levels";
import { confidenceFor, crossChecks, summarizeMarket, warningsFor, type Confidence, type CrossCheck, type MarketData, type Warning } from "./market";
import { aggregateByOwner, formatUnits, percentOf, sha256Hex, snapshotCsv } from "./snapshot";
import type { HoldingEvent } from "./timeline";

// Builds the token report: market data cross-checked between sources, risk
// warnings, and the developer-exit evidence the takeover kit uses. Data sources are passed in so the logic can be
// tested without network access; a missing source means "not configured".

export type Signal = {
  level: Level;
  title: string;
  detail: string;
  // Where the fact comes from, and a link to check it.
  source: string;
  link: { label: string; href: string } | null;
};

export type DeveloperExit = {
  address: string;
  holdingPct: number | null;
  snapshotHoldingPct: number | null;
  // Whole tokens the developer holds now, when it can be worked out.
  holdingNow: number | null;
  lastActivity: { at: string; signature: string } | null;
  daysInactive: number | null;
  sells: { at: string; tx: string; amount: number; usd: number | null; dex: string | null }[];
  transfersOut: { at: string; tx: string; amount: number | null; to: string }[];
  // Every balance change in the window, for the holdings timeline.
  events: HoldingEvent[];
  soldAmount: number;
  soldUsd: number;
  lookbackDays: number;
  walletHistoryChecked: boolean;
};

export type SnapshotSummary = {
  takenAt: string;
  sha256: string;
  holderCount: number;
  accountCount: number;
  truncated: boolean;
  decimals: number;
  top: { owner: string; amount: string; pct: number | null; label: string | null }[];
};

export type EvidenceReport = {
  mint: string;
  generatedAt: string;
  token: {
    name: string | null;
    symbol: string | null;
    imageUrl: string | null;
    gtScore: number | null;
    holderCount: number | null;
    distribution: Record<string, number> | null;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    websites: string[];
    twitter: string | null;
    telegram: string | null;
  } | null;
  // Total supply in whole tokens, when known.
  supply: number | null;
  developer: DeveloperExit | null;
  metadata: { mutable: boolean | null; updateAuthorities: string[] } | null;
  snapshot: SnapshotSummary | null;
  // Market data, cross-source checks and warnings. Optional because kits saved
  // before these existed don't have them.
  market?: MarketData | null;
  checks?: CrossCheck[];
  confidence?: Confidence;
  warnings?: Warning[];
  signals: Signal[];
  verdict: Verdict;
  missing: { section: string; reason: string }[];
  errors: { section: string; message: string }[];
};

// The steps shown while a report builds, in display order.
export const BUILD_STEPS = ["token", "market", "developer", "history", "activity", "control", "snapshot"] as const;
export type BuildStep = (typeof BUILD_STEPS)[number];
export type StepState = "pending" | "active" | "done" | "skipped" | "error";

export type EvidenceSources = {
  now: () => Date;
  lookbackDays: number;
  dateWindows: (now: Date, days: number) => DateWindow[];
  getTokenInfo: (mint: string) => Promise<TokenInfo>;
  getTokenMarket?: (mint: string) => Promise<TokenMarket>;
  getTokenPools?: (mint: string) => Promise<TokenPool[]>;
  getLastActivity: (wallet: string) => Promise<{ at: Date; signature: string } | null>;
  getAsset?: (mint: string) => Promise<AssetInfo>;
  // Supply and authorities from the mint account; used when getAsset isn't configured.
  getMintAccount?: (mint: string) => Promise<MintAccount>;
  getTokenAccounts?: (mint: string) => Promise<{ accounts: TokenAccount[]; truncated: boolean }>;
  getTopHolders?: (mint: string) => Promise<TopHolder[]>;
  getWalletTrades?: (wallet: string, token: string, windows: DateWindow[]) => Promise<WalletTrade[]>;
  getWalletTransfers?: (wallet: string, token: string, windows: DateWindow[]) => Promise<WalletTransfer[]>;
  onStep?: (step: BuildStep, state: StepState) => void;
};

const DAY_MS = 86_400_000;
const TOP_HOLDERS_SHOWN = 10;

export async function buildEvidenceReport(mint: string, src: EvidenceSources): Promise<EvidenceReport> {
  const now = src.now();
  const errors: EvidenceReport["errors"] = [];
  const missing: EvidenceReport["missing"] = [];
  const step = (s: BuildStep, state: StepState) => src.onStep?.(s, state);

  // Runs one data source, recording a missing source or a failure instead of throwing.
  const settle = async <T>(section: string, run: (() => Promise<T>) | undefined, reason: string) => {
    if (!run) {
      missing.push({ section, reason });
      return null;
    }
    try {
      return await run();
    } catch (e) {
      errors.push({ section, message: e instanceof Error ? e.message : String(e) });
      return null;
    }
  };
  const tracked = async <T>(s: BuildStep, work: Promise<T | null>, wasConfigured: boolean) => {
    const value = await work;
    step(s, !wasConfigured ? "skipped" : value === null ? "error" : "done");
    return value;
  };

  step("token", "active");
  step("control", src.getAsset ? "active" : "skipped");
  step("snapshot", src.getTokenAccounts ? "active" : "skipped");

  const infoP = tracked("token", settle("token", () => src.getTokenInfo(mint), ""), true);
  const assetP = tracked("control", settle("metadata", src.getAsset && (() => src.getAsset!(mint)), "Set HELIUS_API_KEY to read metadata authorities"), !!src.getAsset);
  const accountsP = tracked("snapshot", settle("snapshot", src.getTokenAccounts && (() => src.getTokenAccounts!(mint)), "Set HELIUS_API_KEY to take a holder snapshot"), !!src.getTokenAccounts);
  step("market", src.getTokenMarket || src.getTokenPools ? "active" : "skipped");
  const marketP = (async () => {
    const [m, p] = await Promise.all([
      src.getTokenMarket ? settle("market", () => src.getTokenMarket!(mint), "") : null,
      src.getTokenPools ? settle("pools", () => src.getTokenPools!(mint), "") : null,
    ]);
    step("market", !src.getTokenMarket && !src.getTokenPools ? "skipped" : m === null && p === null ? "error" : "done");
    return { token: m, pools: p };
  })();
  // The mint account backs up Helius: used when it isn't configured or its call fails.
  const mintAccountP = src.getMintAccount
    ? assetP.then((a) => (a ? null : settle("mintAccount", () => src.getMintAccount!(mint), "")))
    : Promise.resolve(null);
  const topHoldersP = settle("topHolders", src.getTopHolders && (() => src.getTopHolders!(mint)), "A CoinGecko Analyst key adds holder labels");

  // The developer checks depend on token info; metadata and snapshot keep running meanwhile.
  const developerP = (async () => {
    const info = await infoP;
    step("developer", "active");
    const dev = info?.developer_address ?? null;
    step("developer", dev ? "done" : info ? "skipped" : "error");
    if (!dev) {
      step("history", "skipped");
      step("activity", "skipped");
      return null;
    }
    step("history", src.getWalletTrades ? "active" : "skipped");
    step("activity", "active");
    const windows = src.dateWindows(now, src.lookbackDays);
    const walletReason = "A CoinGecko Analyst key is needed to read the developer's trades and transfers";
    const [activity, trades, transfers] = await Promise.all([
      tracked("activity", settle("developerActivity", () => src.getLastActivity(dev), ""), true),
      settle("developerTrades", src.getWalletTrades && (() => src.getWalletTrades!(dev, mint, windows)), walletReason),
      settle("developerTransfers", src.getWalletTransfers && (() => src.getWalletTransfers!(dev, mint, windows)), walletReason),
    ]);
    if (src.getWalletTrades) step("history", trades === null && transfers === null ? "error" : "done");
    return { dev, activity, trades, transfers };
  })();

  const [info, asset, accounts, topHolders, devData, marketRaw, mintAccount] = await Promise.all([infoP, assetP, accountsP, topHoldersP, developerP, marketP, mintAccountP]);

  // What the chain says about supply and authorities: Helius when configured, else the mint account.
  const chain: AssetInfo | null = asset ?? (mintAccount ? { name: null, symbol: null, mutable: null, updateAuthorities: [], ...mintAccount } : null);
  const decimals = chain?.decimals ?? info?.decimals ?? 0;
  const supply = chain?.supply ? Number(formatUnits(chain.supply, decimals)) : null;
  const snapshot = accounts ? await summarizeSnapshot(accounts, decimals, chain?.supply ?? null, topHolders, now) : null;
  const holders = accounts ? aggregateByOwner(accounts.accounts) : null;

  let developer: DeveloperExit | null = null;
  if (devData) {
    const { dev, activity, trades, transfers } = devData;
    const devTrades = (trades ?? []).filter((t) => t.from_token_address === mint || t.to_token_address === mint);
    const sells = devTrades
      .filter((t) => t.kind === "sell" && t.from_token_address === mint)
      .map((t) => ({ at: t.block_timestamp, tx: t.tx_hash, amount: t.from_token_amount, usd: t.volume_in_usd ?? null, dex: t.pool_dex ?? null }))
      .sort((a, b) => a.at.localeCompare(b.at));
    // A swap also moves tokens, so skip transfers that belong to a trade.
    const tradeTxs = new Set(devTrades.map((t) => t.tx_hash));
    const devTransfers = (transfers ?? []).filter((t) => t.token_address === mint && !tradeTxs.has(t.tx_hash));
    const transfersOut = devTransfers
      .filter((t) => t.direction === "out")
      .map((t) => ({ at: t.block_timestamp, tx: t.tx_hash, amount: t.amount ?? null, to: t.to_address }))
      .sort((a, b) => a.at.localeCompare(b.at));
    const events: HoldingEvent[] = [
      ...devTrades.map((t): HoldingEvent =>
        t.from_token_address === mint
          ? { at: t.block_timestamp, delta: -t.from_token_amount, kind: "sale" }
          : { at: t.block_timestamp, delta: t.to_token_amount, kind: "buy" },
      ),
      ...devTransfers
        .filter((t) => t.amount !== null && t.amount !== undefined)
        .map((t): HoldingEvent =>
          t.direction === "out"
            ? { at: t.block_timestamp, delta: -(t.amount ?? 0), kind: "transfer-out" }
            : { at: t.block_timestamp, delta: t.amount ?? 0, kind: "transfer-in" },
        ),
    ].sort((a, b) => a.at.localeCompare(b.at));

    // A truncated snapshot can miss the developer wallet, so absence only means 0 when complete.
    const devHolding = holders?.find((h) => h.owner === dev)?.amount ?? (holders && !accounts?.truncated ? 0n : null);
    const holdingPct = info?.developer_holding_percentage ?? null;
    const holdingNow =
      devHolding !== null ? Number(formatUnits(devHolding, decimals)) : holdingPct !== null && supply !== null ? (holdingPct / 100) * supply : null;

    developer = {
      address: dev,
      holdingPct,
      snapshotHoldingPct: devHolding !== null && chain?.supply ? percentOf(devHolding, chain.supply) : null,
      holdingNow,
      lastActivity: activity ? { at: activity.at.toISOString(), signature: activity.signature } : null,
      daysInactive: activity ? Math.floor((now.getTime() - activity.at.getTime()) / DAY_MS) : null,
      sells,
      transfersOut,
      events,
      soldAmount: sells.reduce((s, x) => s + x.amount, 0),
      soldUsd: sells.reduce((s, x) => s + (x.usd ?? 0), 0),
      lookbackDays: src.lookbackDays,
      walletHistoryChecked: trades !== null || transfers !== null,
    };
  }

  const token: EvidenceReport["token"] = info
    ? {
        name: info.name ?? asset?.name ?? null,
        symbol: info.symbol ?? asset?.symbol ?? null,
        imageUrl: info.image_url ?? null,
        gtScore: info.gt_score ?? null,
        holderCount: info.holders?.count ?? null,
        distribution: info.holders?.distribution_percentage ?? null,
        mintAuthority: info.mint_authority ?? null,
        freezeAuthority: info.freeze_authority ?? null,
        websites: info.websites ?? [],
        twitter: info.twitter_handle ?? null,
        telegram: info.telegram_handle ?? null,
      }
    : null;
  const metadata = asset ? { mutable: asset.mutable, updateAuthorities: asset.updateAuthorities } : null;
  const market = summarizeMarket(mint, marketRaw.token, marketRaw.pools);
  const checks = crossChecks({
    mint,
    token: marketRaw.token,
    pools: marketRaw.pools,
    info,
    asset: chain,
    supply,
    snapshot: snapshot ? { holderCount: snapshot.holderCount, truncated: snapshot.truncated } : null,
  });
  const warnings = warningsFor({
    market,
    checks,
    developerHoldingPct: developer ? (developer.snapshotHoldingPct ?? developer.holdingPct) : null,
    developerSold: (developer?.sells.length ?? 0) > 0,
    metadataMutable: metadata?.mutable ?? null,
    topHolders: snapshot?.top ?? null,
    now,
  });
  const signals = deriveSignals({ mint, developer, metadata, token, mintAuthority: chain?.mintAuthority ?? null, hasSnapshot: snapshot !== null });

  return {
    mint,
    generatedAt: now.toISOString(),
    token,
    supply,
    developer,
    metadata,
    snapshot,
    market,
    checks,
    confidence: confidenceFor(checks),
    warnings,
    signals,
    verdict: verdictFor(signals, developer),
    missing,
    errors,
  };
}

async function summarizeSnapshot(
  { accounts, truncated }: { accounts: TokenAccount[]; truncated: boolean },
  decimals: number,
  supply: bigint | null,
  topHolders: TopHolder[] | null,
  now: Date,
): Promise<SnapshotSummary> {
  const holders = aggregateByOwner(accounts);
  const labels = new Map((topHolders ?? []).map((h) => [h.address, h.label ?? null]));
  return {
    takenAt: now.toISOString(),
    sha256: await sha256Hex(snapshotCsv(holders, decimals)),
    holderCount: holders.length,
    accountCount: accounts.length,
    truncated,
    decimals,
    top: holders.slice(0, TOP_HOLDERS_SHOWN).map((h) => ({
      owner: h.owner,
      amount: formatUnits(h.amount, decimals),
      pct: supply ? percentOf(h.amount, supply) : null,
      label: labels.get(h.owner) ?? null,
    })),
  };
}

type SignalInput = {
  mint: string;
  developer: DeveloperExit | null;
  metadata: EvidenceReport["metadata"];
  token: EvidenceReport["token"];
  mintAuthority: string | null;
  hasSnapshot: boolean;
};

const ON_CHAIN = "Solana blockchain";

export function deriveSignals({ mint, developer, metadata, token, mintAuthority, hasSnapshot }: SignalInput): Signal[] {
  const signals: Signal[] = [];
  const tokenLink = { label: "Token on Solscan", href: solscanUrl("token", mint) };
  if (!developer) {
    signals.push({
      level: "check",
      title: "Developer wallet not found",
      detail: "CoinGecko doesn't list a developer wallet for this token, so we can't check their exit automatically.",
      source: "CoinGecko API",
      link: tokenLink,
    });
  } else {
    const walletLink = { label: `Wallet ${shortAddress(developer.address)}`, href: solscanUrl("account", developer.address) };
    const pct = developer.snapshotHoldingPct ?? developer.holdingPct;
    const holdingSource = developer.snapshotHoldingPct !== null && hasSnapshot ? "CoinGecko API · Holder snapshot" : "CoinGecko API";
    if (pct !== null) {
      if (pct === 0) {
        signals.push({ level: "strong", title: "Developer holds 0% of supply", detail: "The developer wallet holds none of the token.", source: holdingSource, link: walletLink });
      } else if (pct < 1) {
        signals.push({ level: "supports", title: `Developer holds ${pct}% of supply`, detail: "Less than 1% of supply is left in the developer wallet.", source: holdingSource, link: walletLink });
      } else {
        signals.push({ level: "against", title: `Developer still holds ${pct}% of supply`, detail: "A developer who still holds a large share may not have left.", source: holdingSource, link: walletLink });
      }
    }
    const days = developer.daysInactive;
    const activity = developer.lastActivity;
    if (days !== null && activity) {
      const txLink = { label: `Tx ${shortAddress(activity.signature)}`, href: solscanUrl("tx", activity.signature) };
      if (days >= 30) {
        signals.push({ level: "strong", title: `No developer activity for ${days} days`, detail: `The developer wallet hasn't sent or received anything since ${formatDate(activity.at)}.`, source: ON_CHAIN, link: txLink });
      } else if (days >= 7) {
        signals.push({ level: "supports", title: `No developer activity for ${days} days`, detail: "Inactive for over a week. Some listing sites want a longer silence.", source: ON_CHAIN, link: txLink });
      } else {
        const when = days === 0 ? "today" : `${plural(days, "day")} ago`;
        signals.push({ level: "against", title: `Developer wallet active ${when}`, detail: "Recent activity weakens a claim that the developer left.", source: ON_CHAIN, link: txLink });
      }
    }
    if (developer.sells.length > 0) {
      const approx = developer.soldUsd > 0 ? ` (about ${usd(Math.round(developer.soldUsd))})` : "";
      const first = developer.sells[0].at;
      const last = developer.sells.at(-1)!.at;
      signals.push({
        level: "supports",
        title: `Developer sold ${developer.sells.length === 1 ? "once" : `${developer.sells.length} times`}${approx}`,
        detail: developer.sells.length === 1 ? `Sale on ${formatDate(first)}.` : `Sales between ${formatDate(first)} and ${formatDate(last)}.`,
        source: "CoinGecko API",
        link: { label: plural(developer.sells.length, "transaction"), href: "#developer" },
      });
    }
    if (developer.transfersOut.length > 0) {
      const recipients = new Set(developer.transfersOut.map((t) => t.to)).size;
      signals.push({
        level: "check",
        title: `Developer moved tokens to ${plural(recipients, "other wallet")}`,
        detail: "These wallets may also belong to the developer. Check them before you submit.",
        source: "CoinGecko API",
        link: { label: plural(developer.transfersOut.length, "transfer"), href: "#developer" },
      });
    }
  }
  if (metadata) {
    const devControls = developer && metadata.updateAuthorities.includes(developer.address);
    if (metadata.mutable === false) {
      signals.push({ level: "supports", title: "Token metadata is locked", detail: "Nobody can change the token's name, logo or links.", source: ON_CHAIN, link: tokenLink });
    } else if (devControls) {
      signals.push({ level: "against", title: "Developer can still change the token's metadata", detail: "The developer wallet can still rewrite the token's name, logo and links.", source: ON_CHAIN, link: tokenLink });
    } else if (metadata.mutable && metadata.updateAuthorities.length > 0) {
      signals.push({
        level: "check",
        title: "Token metadata can still be changed",
        detail: `${metadata.updateAuthorities.map(shortAddress).join(", ")} can still change the token's name, logo and links.`,
        source: ON_CHAIN,
        link: tokenLink,
      });
    }
  }
  if (mintAuthority || token?.mintAuthority === "yes") {
    signals.push({ level: "against", title: "New tokens can still be created", detail: "Someone still holds the power to mint more of this token.", source: mintAuthority ? ON_CHAIN : "CoinGecko API", link: tokenLink });
  }
  return signals;
}

export function verdictFor(signals: Signal[], developer: DeveloperExit | null): Verdict {
  if (!developer) return "check";
  const counts = countLevels(signals.map((s) => s.level));
  if (counts.strong + counts.supports === 0) return "check";
  if (counts.against > 0) return "against";
  return counts.strong >= 2 ? "strong" : "supports";
}
