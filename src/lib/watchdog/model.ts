import type { OfficialLinks } from "../kits/model";

// Watchdog: a daily check that the listing sites show a kit's official links,
// plus alerts for lookalike tokens. Shared by the server and the browser.

export type SiteId = "coingecko" | "geckoterminal" | "dexscreener" | "jupiter" | "solscan" | "pumpfun";

export const SITES: Record<SiteId, { name: string; url: (mint: string) => string; source: string }> = {
  coingecko: { name: "CoinGecko", url: (m) => `https://www.coingecko.com/en/coins/${m}`, source: "CoinGecko API" },
  geckoterminal: { name: "GeckoTerminal", url: (m) => `https://www.geckoterminal.com/solana/tokens/${m}`, source: "CoinGecko on-chain API" },
  dexscreener: { name: "DEX Screener", url: (m) => `https://dexscreener.com/solana/${m}`, source: "DEX Screener API" },
  jupiter: { name: "Jupiter", url: (m) => `https://jup.ag/tokens/${m}`, source: "Jupiter token API" },
  // Solscan and pump.fun show the links saved in the token's on-chain metadata.
  solscan: { name: "Solscan", url: (m) => `https://solscan.io/token/${m}`, source: "On-chain metadata" },
  pumpfun: { name: "pump.fun", url: (m) => `https://pump.fun/coin/${m}`, source: "On-chain metadata" },
};

export type LinkKind = "website" | "x" | "telegram";
export type FoundLinks = Partial<Record<LinkKind, string>>;

export type ListingStatus =
  // The site shows the official links.
  | "match"
  // The site shows at least one link that isn't official.
  | "differs"
  // Listed, but without one or more of the official links.
  | "missing"
  | "not-listed"
  // We couldn't reach the site this time.
  | "unavailable";

export type ListingResult = {
  site: SiteId;
  status: ListingStatus;
  found: FoundLinks;
  // Which official links the site gets wrong or leaves out.
  wrong: LinkKind[];
  absent: LinkKind[];
};

export type AlertKind = "listing-changed" | "wrong-link" | "lookalike-token" | "copied-links";

export type Alert = {
  id: string;
  kitId: string;
  kind: AlertKind;
  title: string;
  detail: string;
  url: string | null;
  createdAt: string;
  readAt: string | null;
};

export type WatchdogState = {
  kitId: string;
  activeUntil: string | null;
  email: string | null;
  telegramConnected: boolean;
  results: ListingResult[];
  lastCheckedAt: string | null;
};

// Links as comparable values: lowercase host and path, no protocol, "www." or
// trailing slash; X and Telegram reduced to the handle.
export function normalizeLink(kind: LinkKind, value: string): string {
  const v = value.trim().toLowerCase();
  if (kind === "x") {
    const path = v.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//, "").replace(/^@/, "").replace(/[?#].*$/, "").replace(/\/$/, "");
    // Community links (x.com/i/communities/…) keep their whole path; profiles keep the handle.
    return path.startsWith("i/") ? path : path.replace(/\/.*$/, "");
  }
  if (kind === "telegram") return v.replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//, "").replace(/^@/, "").replace(/[?#].*$/, "").replace(/\/$/, "");
  return v.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/$/, "");
}

export function officialOf(links: OfficialLinks): FoundLinks {
  const out: FoundLinks = {};
  if (links.website) out.website = normalizeLink("website", links.website);
  if (links.x) out.x = normalizeLink("x", links.x);
  if (links.telegram) out.telegram = normalizeLink("telegram", links.telegram);
  return out;
}

// How a site's links compare with the official ones.
export function compareListing(site: SiteId, official: FoundLinks, listed: FoundLinks | null | "unavailable"): ListingResult {
  if (listed === "unavailable") return { site, status: "unavailable", found: {}, wrong: [], absent: [] };
  if (listed === null) return { site, status: "not-listed", found: {}, wrong: [], absent: [] };
  const found: FoundLinks = {};
  const wrong: LinkKind[] = [];
  const absent: LinkKind[] = [];
  for (const kind of Object.keys(official) as LinkKind[]) {
    const shown = listed[kind] ? normalizeLink(kind, listed[kind]!) : null;
    if (shown) found[kind] = shown;
    if (!shown) absent.push(kind);
    else if (shown !== official[kind]) wrong.push(kind);
  }
  const status: ListingStatus = wrong.length ? "differs" : absent.length ? "missing" : "match";
  return { site, status, found, wrong, absent };
}

export const LINK_NAME: Record<LinkKind, string> = { website: "website", x: "X account", telegram: "Telegram" };

// A normalized link as people read it: "@handle", "x.com/i/communities/…", "t.me/group".
export function displayLink(kind: LinkKind, value: string): string {
  if (kind === "x") return value.includes("/") ? `x.com/${value}` : `@${value}`;
  if (kind === "telegram") return `t.me/${value}`;
  return value;
}
