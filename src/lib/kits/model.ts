import type { EvidenceReport } from "../evidence";
import type { PlatformId, PlatformStatus } from "./platforms";

// A takeover kit: one lead wallet's case for one token. Shared by the server and the wizard.

export type OfficialLinks = {
  website: string | null;
  x: string | null; // handle, without @
  telegram: string | null; // handle or invite path, without t.me/
  discord: string | null; // full invite URL
  logo: string | null; // https URL of the new logo
};

// The lead's own progress through the submission pack. Not part of the fingerprint.
export type PlatformTrack = { status: PlatformStatus; checks: string[]; note: string; updatedAt: string | null };
export type PackState = { announcementUrl: string | null; platforms: Partial<Record<PlatformId, PlatformTrack>> };

export const EMPTY_PACK: PackState = { announcementUrl: null, platforms: {} };

export type Kit = {
  id: string;
  mint: string;
  lead: string;
  status: "draft" | "recorded";
  links: OfficialLinks;
  description: string;
  context: string;
  report: EvidenceReport;
  pack: PackState;
  packSha256: string | null;
  memo: string | null;
  anchorSignature: string | null;
  anchorChain: string | null;
  recordedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// The full holder list behind a kit's evidence snapshot, as canonical CSV.
export type HolderSnapshot = {
  kitId: string;
  sha256: string;
  takenAt: string;
  holderCount: number;
  truncated: boolean;
  decimals: number;
  // Total supply in raw units when known, for "% of supply".
  supplyRaw: string | null;
  csv: string;
};

// A holder's signed support for a recorded kit, weighted by their snapshot balance.
export type Endorsement = {
  kitId: string;
  wallet: string;
  message: string;
  signature: string;
  amountRaw: string;
  createdAt: string;
};

export type SupportTotals = { signers: number; amountRaw: string; pct: number | null };

export const EMPTY_LINKS: OfficialLinks = { website: null, x: null, telegram: null, discord: null, logo: null };

export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 600;
export const CONTEXT_MAX = 1000;

export type LinksInput = Partial<Record<keyof OfficialLinks, string>>;
export type LinkErrors = Partial<Record<keyof OfficialLinks | "description", string>>;

function httpsUrl(value: string): URL | null {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === "https:" && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

// Accepts "@name", "name" or a profile URL and returns the bare handle.
function handleFrom(value: string, hosts: string[]): string | null {
  let v = value.trim();
  const url = /[/.]/.test(v) ? httpsUrl(v) : null;
  if (url) {
    if (!hosts.includes(url.hostname.replace(/^www\./, ""))) return null;
    v = url.pathname.split("/").filter(Boolean)[0] ?? "";
  }
  v = v.replace(/^@/, "");
  return /^[A-Za-z0-9_+-]{1,64}$/.test(v) ? v : null;
}

// Normalizes the links form. Blank fields become null; invalid ones get an error message.
export function normalizeLinks(input: LinksInput): { links: OfficialLinks; errors: LinkErrors } {
  const errors: LinkErrors = {};
  const links: OfficialLinks = { ...EMPTY_LINKS };
  const value = (k: keyof OfficialLinks) => input[k]?.trim() ?? "";

  if (value("website")) {
    const url = httpsUrl(value("website"));
    if (url) links.website = url.toString();
    else errors.website = "Enter a full web address, like https://yourtoken.xyz.";
  }
  if (value("x")) {
    links.x = handleFrom(value("x"), ["x.com", "twitter.com"]);
    if (!links.x) errors.x = "Enter your X handle, like @yourtoken, or its x.com link.";
  }
  if (value("telegram")) {
    links.telegram = handleFrom(value("telegram"), ["t.me", "telegram.me"]);
    if (!links.telegram) errors.telegram = "Enter your Telegram group, like t.me/yourtoken.";
  }
  if (value("discord")) {
    const url = httpsUrl(value("discord"));
    if (url && ["discord.gg", "discord.com"].includes(url.hostname.replace(/^www\./, ""))) links.discord = url.toString();
    else errors.discord = "Enter a Discord invite link, like https://discord.gg/yourtoken.";
  }
  if (value("logo")) {
    const url = httpsUrl(value("logo"));
    if (url) links.logo = url.toString();
    else errors.logo = "Enter a link to the logo image, starting with https://.";
  }
  if (!links.x && !links.telegram && !errors.x && !errors.telegram) {
    errors.x = "Add at least your X account or Telegram group.";
  }
  return { links, errors };
}

export function linkUrl(kind: keyof OfficialLinks, value: string): string {
  if (kind === "x") return `https://x.com/${value}`;
  if (kind === "telegram") return `https://t.me/${value}`;
  return value;
}

export function newKitId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return `ck_${[...bytes].map((b) => alphabet[b % alphabet.length]).join("")}`;
}
