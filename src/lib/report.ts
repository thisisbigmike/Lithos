import "server-only";
import { isAddress } from "@solana/kit";
import { io } from "next/cache";
import * as cg from "./coingecko";
import { coingeckoConfig, heliusApiKey, lookbackDays } from "./config";
import { BUILD_STEPS, buildEvidenceReport, type BuildStep, type EvidenceReport, type EvidenceSources, type StepState } from "./evidence";
import * as helius from "./helius";
import type { HolderSnapshot } from "./kits/model";
import { aggregateByOwner, sha256Hex, snapshotCsv, type Holder } from "./snapshot";

export function isValidMint(value: string): boolean {
  return isAddress(value);
}

// Reports are cached for 10 minutes per token to save API credits. This lives in
// server memory, so each server instance keeps its own copy.
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; report: EvidenceReport }>();

type OnStep = (step: BuildStep, state: StepState) => void;

// Wires the real CoinGecko and Helius clients into the report builder. Sources
// without credentials are left out, and the report lists them as missing.
function liveSources(onStep?: OnStep): EvidenceSources {
  const hasWalletAccess = coingeckoConfig().plan === "pro";
  const hasHelius = heliusApiKey() !== "";
  return {
    now: () => new Date(),
    lookbackDays: lookbackDays(),
    dateWindows: cg.dateWindows,
    getTokenInfo: cg.getTokenInfo,
    getTokenMarket: cg.getTokenMarket,
    getTokenPools: cg.getTokenPools,
    getLastActivity: helius.getLastActivity,
    getAsset: hasHelius ? helius.getAsset : undefined,
    getMintAccount: helius.getMintAccount,
    getTokenAccounts: hasHelius ? (m) => helius.getTokenAccounts(m) : undefined,
    getTopHolders: hasWalletAccess ? cg.getTopHolders : undefined,
    getWalletTrades: hasWalletAccess ? cg.getWalletTrades : undefined,
    getWalletTransfers: hasWalletAccess ? cg.getWalletTransfers : undefined,
    onStep,
  };
}

export async function getEvidenceReport(mint: string, onStep?: OnStep): Promise<EvidenceReport> {
  // The report reads the clock and live chain data, so it must run per request
  // and never be captured in a prerendered shell.
  await io();
  const hit = cache.get(mint);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    for (const s of BUILD_STEPS) onStep?.(s, "done");
    return hit.report;
  }
  const report = await buildEvidenceReport(mint, liveSources(onStep));
  // Only cache complete reports, so "Try again" after a failed check really retries.
  if (report.token && report.errors.length === 0) cache.set(mint, { at: Date.now(), report });
  return report;
}

// A fresh report for a kit, plus the full holder list behind its snapshot, so
// holder support can be weighted by the same balances the fingerprint covers.
export async function buildKitEvidence(mint: string): Promise<{ report: EvidenceReport; snapshot: Omit<HolderSnapshot, "kitId"> | null }> {
  await io();
  const base = liveSources();
  const captured: { accounts?: Awaited<ReturnType<typeof helius.getTokenAccounts>>; supply?: bigint | null } = {};
  const report = await buildEvidenceReport(mint, {
    ...base,
    getAsset: base.getAsset && (async (m) => {
      const asset = await base.getAsset!(m);
      captured.supply = asset.supply;
      return asset;
    }),
    getTokenAccounts: base.getTokenAccounts && (async (m) => (captured.accounts = await base.getTokenAccounts!(m))),
  });
  if (!report.snapshot || !captured.accounts) return { report, snapshot: null };
  const holders = aggregateByOwner(captured.accounts.accounts);
  const csv = snapshotCsv(holders, report.snapshot.decimals);
  return {
    report,
    snapshot: {
      sha256: await sha256Hex(csv),
      takenAt: report.snapshot.takenAt,
      holderCount: holders.length,
      truncated: captured.accounts.truncated,
      decimals: report.snapshot.decimals,
      supplyRaw: captured.supply?.toString() ?? null,
      csv,
    },
  };
}

export type HolderSnapshotFile = {
  csv: string;
  sha256: string;
  truncated: boolean;
  holders: Holder[];
  decimals: number;
  supply: bigint | null;
  name: string | null;
  symbol: string | null;
};

// A fresh holder snapshot: the canonical CSV and its hash, plus what the
// formatted spreadsheet needs.
export async function getSnapshotFile(mint: string): Promise<HolderSnapshotFile> {
  const [{ accounts, truncated }, asset] = await Promise.all([helius.getTokenAccounts(mint), helius.getAsset(mint)]);
  const holders = aggregateByOwner(accounts);
  const decimals = asset.decimals ?? 0;
  const csv = snapshotCsv(holders, decimals);
  return {
    csv,
    sha256: await sha256Hex(csv),
    truncated,
    holders,
    decimals,
    supply: asset.supply,
    name: asset.name,
    symbol: asset.symbol,
  };
}

