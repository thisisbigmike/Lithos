import "server-only";
import { coingeckoConfig } from "../config";
import { getMetadataUri } from "../helius";
import type { FoundLinks, SiteId } from "./model";

// What each listing site shows for a token's links. null: the site doesn't list
// the token. "unavailable": we couldn't ask it this time.
export type Listed = FoundLinks | null | "unavailable";

const TIMEOUT_MS = 12_000;

async function getJson(url: string, headers: Record<string, string> = {}): Promise<{ status: number; body: unknown }> {
  const res = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  return { status: res.status, body: res.ok ? await res.json() : null };
}

function cgBase(onchain: boolean): { base: string; headers: Record<string, string> } {
  const { plan, apiKey } = coingeckoConfig();
  if (plan === "pro") return { base: `https://pro-api.coingecko.com/api/v3${onchain ? "/onchain" : ""}`, headers: { "x-cg-pro-api-key": apiKey } };
  if (plan === "demo") return { base: `https://api.coingecko.com/api/v3${onchain ? "/onchain" : ""}`, headers: { "x-cg-demo-api-key": apiKey } };
  return { base: onchain ? "https://api.geckoterminal.com/api/v2" : "https://api.coingecko.com/api/v3", headers: {} };
}

const clean = (links: FoundLinks): FoundLinks =>
  Object.fromEntries(Object.entries(links).filter(([, v]) => typeof v === "string" && v.trim())) as FoundLinks;

async function coingecko(mint: string): Promise<Listed> {
  const { base, headers } = cgBase(false);
  const { status, body } = await getJson(`${base}/coins/solana/contract/${mint}`, headers);
  if (status === 404) return null;
  if (!body) return "unavailable";
  const l = (body as { links?: { homepage?: string[]; twitter_screen_name?: string; telegram_channel_identifier?: string } }).links ?? {};
  return clean({ website: l.homepage?.find(Boolean), x: l.twitter_screen_name, telegram: l.telegram_channel_identifier });
}

async function geckoterminal(mint: string): Promise<Listed> {
  const { base, headers } = cgBase(true);
  const { status, body } = await getJson(`${base}/networks/solana/tokens/${mint}/info`, headers);
  if (status === 404) return null;
  if (!body) return "unavailable";
  const a = (body as { data?: { attributes?: { websites?: string[]; twitter_handle?: string; telegram_handle?: string } } }).data?.attributes ?? {};
  return clean({ website: a.websites?.[0], x: a.twitter_handle, telegram: a.telegram_handle });
}

type DexPair = {
  baseToken: { address: string; symbol: string; name: string };
  info?: { websites?: { url: string }[]; socials?: { type: string; url: string }[] };
  pairCreatedAt?: number;
  url?: string;
};

export function dexLinks(pair: DexPair): FoundLinks {
  const social = (type: string) => pair.info?.socials?.find((s) => s.type === type)?.url;
  return clean({ website: pair.info?.websites?.[0]?.url, x: social("twitter"), telegram: social("telegram") });
}

async function dexscreener(mint: string): Promise<Listed> {
  const { status, body } = await getJson(`https://api.dexscreener.com/tokens/v1/solana/${mint}`);
  if (!body) return status === 404 ? null : "unavailable";
  const pairs = body as DexPair[];
  const withInfo = pairs.find((p) => p.info && (p.info.websites?.length || p.info.socials?.length));
  if (!pairs.length) return null;
  return withInfo ? dexLinks(withInfo) : {};
}

async function jupiter(mint: string): Promise<Listed> {
  const { body } = await getJson(`https://lite-api.jup.ag/tokens/v2/search?query=${mint}`);
  if (!body) return "unavailable";
  const t = (body as { id: string; website?: string; twitter?: string; telegram?: string }[]).find((x) => x.id === mint);
  return t ? clean({ website: t.website, x: t.twitter, telegram: t.telegram }) : null;
}

// The links saved in the token's own metadata, which Solscan and pump.fun show.
async function metadata(mint: string): Promise<Listed> {
  const { jsonUri, externalUrl } = await getMetadataUri(mint);
  if (!jsonUri) return clean({ website: externalUrl ?? undefined });
  const { body } = await getJson(jsonUri).catch(() => ({ status: 0, body: null }));
  if (!body) return "unavailable";
  const j = body as { website?: string; twitter?: string; telegram?: string; external_url?: string; extensions?: Record<string, string> };
  return clean({
    website: j.website ?? j.extensions?.website ?? j.external_url ?? externalUrl ?? undefined,
    x: j.twitter ?? j.extensions?.twitter,
    telegram: j.telegram ?? j.extensions?.telegram,
  });
}

// Asks every site at once. A site that errors counts as unavailable, never as a change.
export async function fetchListings(mint: string): Promise<Record<SiteId, Listed>> {
  const safe = (p: Promise<Listed>) => p.catch(() => "unavailable" as const);
  const meta = safe(metadata(mint));
  const [cg, gt, dex, jup, onchain] = await Promise.all([safe(coingecko(mint)), safe(geckoterminal(mint)), safe(dexscreener(mint)), safe(jupiter(mint)), meta]);
  return {
    coingecko: cg,
    geckoterminal: gt,
    dexscreener: dex,
    jupiter: jup,
    solscan: onchain,
    // pump.fun only lists tokens launched there; their addresses end in "pump".
    pumpfun: mint.endsWith("pump") ? onchain : null,
  };
}

export type Lookalike = { mint: string; symbol: string; name: string; url: string; links: FoundLinks; createdAt: number | null };

// Other Solana tokens with the same ticker or name, from DEX Screener search.
export async function findLookalikes(mint: string, symbol: string | null, name: string | null): Promise<Lookalike[] | "unavailable"> {
  const query = symbol || name;
  if (!query) return [];
  const { body } = await getJson(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`).catch(() => ({ status: 0, body: null }));
  if (!body) return "unavailable";
  const same = (a: string | null, b: string) => !!a && a.trim().toLowerCase() === b.trim().toLowerCase();
  const byMint = new Map<string, Lookalike>();
  for (const p of (body as { pairs?: (DexPair & { chainId: string })[] }).pairs ?? []) {
    if (p.chainId !== "solana" || p.baseToken.address === mint || byMint.has(p.baseToken.address)) continue;
    if (!same(symbol, p.baseToken.symbol) && !same(name, p.baseToken.name)) continue;
    byMint.set(p.baseToken.address, {
      mint: p.baseToken.address,
      symbol: p.baseToken.symbol,
      name: p.baseToken.name,
      url: p.url ?? `https://dexscreener.com/solana/${p.baseToken.address}`,
      links: dexLinks(p),
      createdAt: p.pairCreatedAt ?? null,
    });
  }
  return [...byMint.values()];
}
