import { txExplorerUrl } from "../chain";
import type { EvidenceReport } from "../evidence";
import { formatDate, plural, shortAddress } from "../format";
import { LEVEL_ORDER } from "../levels";
import { linkUrl, type Kit } from "./model";

// The listing sites a submission pack covers: what each asks for, where to
// submit, and the fields to copy, filled in from the kit. Requirements are
// summarized from each site's own guide, linked as `guide`.

export const PLATFORM_IDS = ["coingecko", "geckoterminal", "dexscreener", "jupiter", "solscan", "pumpfun"] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export const PLATFORM_STATUSES = ["not-submitted", "submitted", "approved", "rejected"] as const;
export type PlatformStatus = (typeof PLATFORM_STATUSES)[number];

export const STATUS_LABEL: Record<PlatformStatus, string> = {
  "not-submitted": "Not submitted",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};

export type PackUrls = { report: string; links: string; pdf: string; tx: string | null };

export type PackField = { label: string; value: string; long?: boolean };

export type Platform = {
  id: PlatformId;
  name: string;
  guide: { label: string; url: string };
  cost: string;
  asks: string[];
  steps: string[];
  checks: { id: string; label: string }[];
  fields: (kit: Kit, urls: PackUrls, announcementUrl: string | null) => PackField[];
};

const CHECK_POST = { id: "post", label: "Verification post published on your new X account" };
const CHECK_LOGO = { id: "logo", label: "New logo uploaded" };
const CHECK_REPORT = { id: "report", label: "Evidence report link added" };
const CHECK_TX = { id: "tx", label: "Fingerprint transaction link added" };

function socials(kit: Kit): PackField[] {
  return (["x", "telegram", "discord"] as const)
    .filter((k) => kit.links[k])
    .map((k) => ({ label: k === "x" ? "X" : k === "telegram" ? "Telegram" : "Discord", value: linkUrl(k, kit.links[k]!) }));
}

function basics(kit: Kit): PackField[] {
  const token = kit.report.token;
  return [
    { label: "Token address", value: kit.mint },
    ...(token?.name ? [{ label: "Token name", value: token.name }] : []),
    ...(token?.symbol ? [{ label: "Ticker", value: token.symbol }] : []),
    ...(kit.links.website ? [{ label: "Website", value: kit.links.website }] : []),
  ];
}

// Plain-text summary of the evidence for "developer inactivity" style fields.
export function evidenceSummary(report: EvidenceReport, urls: PackUrls): string {
  const signals = [...report.signals]
    .filter((s) => s.level !== "check")
    .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  const lines = signals.map((s) => `- ${s.title}. ${s.detail} (Source: ${s.source}${s.link?.href.startsWith("http") ? `, ${s.link.href}` : ""})`);
  const dev = report.developer;
  return [
    dev ? `Developer wallet: ${dev.address}.` : "CoinGecko lists no developer wallet for this token.",
    ...lines,
    `Full evidence report (generated ${formatDate(report.generatedAt)}): ${urls.report}`,
    `PDF: ${urls.pdf}`,
    ...(urls.tx ? [`The evidence pack's fingerprint is recorded on Solana: ${urls.tx}`] : []),
  ].join("\n");
}

function supportLines(urls: PackUrls, announcementUrl: string | null): string {
  return [announcementUrl ? `Announcement from our new official X account: ${announcementUrl}` : null, `Official links page with holder support: ${urls.links}`]
    .filter(Boolean)
    .join("\n");
}

export const PLATFORMS: Platform[] = [
  {
    id: "coingecko",
    name: "CoinGecko",
    guide: { label: "CoinGecko’s CTO guidelines", url: "https://support.coingecko.com/articles/6109748843-guidelines-for-community-takeover-cto-updates" },
    cost: "Free review takes up to 5 days. Fast Pass reviews within 24 hours for a fee.",
    asks: [
      "Concrete evidence that the original developer is no longer active",
      "Evidence of malicious intent, if there was any",
      "A verification post from your new official social account showing community support",
    ],
    steps: [
      "Log in to CoinGecko and open the Partners Platform.",
      "Go to Request & Listing, then Update Coin or Token Info.",
      "Choose “Community Takeover (CTO)” as the update type.",
      "Copy the fields below into the form, then submit.",
    ],
    checks: [CHECK_POST, CHECK_LOGO, CHECK_REPORT, CHECK_TX],
    fields: (kit, urls, announcementUrl) => [
      { label: "Update type", value: "Community Takeover (CTO)" },
      ...basics(kit),
      { label: "Developer inactivity evidence", value: evidenceSummary(kit.report, urls), long: true },
      { label: "CTO announcement links", value: supportLines(urls, announcementUrl), long: true },
      { label: "Project description", value: kit.description, long: true },
      ...socials(kit),
      ...(kit.links.logo ? [{ label: "Logo", value: kit.links.logo }] : []),
      ...(kit.context ? [{ label: "Additional information", value: kit.context, long: true }] : []),
    ],
  },
  {
    id: "geckoterminal",
    name: "GeckoTerminal",
    guide: { label: "About GeckoTerminal Fast Pass", url: "https://support.coingecko.com/hc/en-us/articles/45530595319449-What-is-GeckoTerminal-Fast-Pass" },
    cost: "Fast Pass is $199 per request and prioritizes a response within 24 hours.",
    asks: ["The token’s updated name, links and logo", "Evidence that supports the change, from your official accounts"],
    steps: ["Open the token on GeckoTerminal and request a token info update.", "Copy the fields below into the request.", "Add Fast Pass if you need a faster review."],
    checks: [CHECK_POST, CHECK_LOGO, CHECK_REPORT],
    fields: (kit, urls, announcementUrl) => [
      ...basics(kit),
      { label: "Description", value: kit.description, long: true },
      ...socials(kit),
      ...(kit.links.logo ? [{ label: "Logo", value: kit.links.logo }] : []),
      { label: "Supporting evidence", value: `${supportLines(urls, announcementUrl)}\nEvidence report: ${urls.report}`, long: true },
    ],
  },
  {
    id: "dexscreener",
    name: "DEX Screener",
    guide: { label: "DEX Screener marketplace", url: "https://marketplace.dexscreener.com/" },
    cost: "Paid. DEX Screener sells a Community Takeover (CTO) order alongside Enhanced Token Info.",
    asks: ["The token address on Solana", "Your new description, links and images", "Proof the community runs the token now"],
    steps: ["Open the DEX Screener marketplace and choose the Community Takeover order.", "Enter the token address and copy the fields below.", "Pay and submit."],
    checks: [CHECK_POST, CHECK_LOGO, CHECK_REPORT],
    fields: (kit, urls, announcementUrl) => [
      { label: "Chain", value: "Solana" },
      ...basics(kit),
      { label: "Description", value: kit.description, long: true },
      ...socials(kit),
      ...(kit.links.logo ? [{ label: "Icon", value: kit.links.logo }] : []),
      { label: "Takeover evidence", value: `${supportLines(urls, announcementUrl)}\nEvidence report: ${urls.report}`, long: true },
    ],
  },
  {
    id: "jupiter",
    name: "Jupiter",
    guide: { label: "Jupiter’s metadata update guide", url: "https://docs.jup.ag/user-docs/launch/vrfd/token-metadata-updates" },
    cost: "Standard review is free (sign in with X). Express review is paid. Reviews usually take 2–3 business days.",
    asks: [
      "The fields you want changed: logo, name, symbol, description and socials",
      "Verifiable public sources, like announcements from your official X account",
    ],
    steps: [
      `Open verified.jup.ag/dashboard/<token address> and select Update.`,
      "Choose Standard Review (free) or Express Review (paid).",
      "Fill in the fields below in one submission, then submit.",
    ],
    checks: [CHECK_POST, CHECK_LOGO, CHECK_REPORT],
    fields: (kit, urls, announcementUrl) => [
      { label: "Dashboard", value: `https://verified.jup.ag/dashboard/${kit.mint}` },
      ...(kit.report.token?.name ? [{ label: "Name", value: kit.report.token.name }] : []),
      ...(kit.report.token?.symbol ? [{ label: "Symbol", value: kit.report.token.symbol }] : []),
      { label: "Description", value: kit.description, long: true },
      ...(kit.links.website ? [{ label: "Website", value: kit.links.website }] : []),
      ...socials(kit),
      ...(kit.links.logo ? [{ label: "Logo", value: kit.links.logo }] : []),
      { label: "Public sources", value: `${supportLines(urls, announcementUrl)}\nEvidence report: ${urls.report}`, long: true },
    ],
  },
  {
    id: "solscan",
    name: "Solscan",
    guide: { label: "Solscan’s token update guideline", url: "https://info.solscan.io/solscan-token-update-guideline" },
    cost: "Free. A paid plan offers a 24-hour turnaround.",
    asks: [
      "Request type “Community Takeover”",
      "An email on your project’s domain, or one listed on your website",
      "Full links to socials (not just handles), a public logo link and a neutral description",
      "One submission per token: every submission is final",
    ],
    steps: ["Open Solscan’s token update form from the guideline.", "Choose “Community Takeover” as the request type.", "Copy the fields below. Double-check them: you can’t edit after sending."],
    checks: [CHECK_POST, CHECK_LOGO, CHECK_REPORT, CHECK_TX],
    fields: (kit, urls) => [
      { label: "Request type", value: "Community Takeover" },
      ...basics(kit),
      { label: "Short description", value: kit.description, long: true },
      ...socials(kit),
      ...(kit.links.logo ? [{ label: "Link to token logo", value: kit.links.logo }] : []),
      { label: "Supporting documents", value: `Evidence report: ${urls.report}\nPDF: ${urls.pdf}${urls.tx ? `\nRecorded on Solana: ${urls.tx}` : ""}`, long: true },
    ],
  },
  {
    id: "pumpfun",
    name: "pump.fun",
    guide: { label: "pump.fun", url: "https://pump.fun/" },
    cost: "Only for tokens launched on pump.fun. Approval is at pump.fun’s discretion.",
    asks: ["Evidence that the creator abandoned the token", "Evidence that the community backs your team as takeover admins"],
    steps: ["Find pump.fun’s current community takeover process on pump.fun.", "Share the evidence and support links below.", "If approved, admins can manage the token’s creator-fee sharing."],
    checks: [CHECK_POST, CHECK_REPORT],
    fields: (kit, urls, announcementUrl) => [
      { label: "Token address", value: kit.mint },
      { label: "Lead wallet", value: kit.lead },
      { label: "Evidence", value: evidenceSummary(kit.report, urls), long: true },
      { label: "Community support", value: supportLines(urls, announcementUrl), long: true },
    ],
  },
];

export function packUrls(kit: Kit, origin: string): PackUrls {
  return {
    report: `${origin}/report/${kit.mint}`,
    links: `${origin}/t/${kit.mint}`,
    pdf: `${origin}/api/kits/${kit.id}/pdf`,
    tx: kit.anchorSignature ? txExplorerUrl(kit.anchorSignature) : null,
  };
}

// Tips shown when a site rejects a request, based on what the evidence lacks.
export function rejectionTips(kit: Kit, supportPct: number | null): string[] {
  const tips: string[] = [];
  const dev = kit.report.developer;
  if (dev?.daysInactive !== null && dev?.daysInactive !== undefined && dev.daysInactive < 30) {
    const when = dev.daysInactive === 0 ? "on the day of the report" : `${plural(dev.daysInactive, "day")} before the report`;
    tips.push(`The developer wallet was active ${when}. A longer silence is stronger evidence; start a new kit with fresh evidence later.`);
  }
  if (supportPct === null || supportPct < 10) tips.push("Collect more holder support and share the official-links page again.");
  if (!kit.links.logo) tips.push("Add a logo link: most sites require one.");
  tips.push(`Make sure your verification post on X is public and links to your official-links page (${shortAddress(kit.mint)}).`);
  return tips;
}
