import { shortAddress } from "../format";
import { displayLink, LINK_NAME, SITES, type Alert, type FoundLinks, type LinkKind, type ListingResult } from "./model";
import type { Lookalike } from "./sources";

// Turns one Watchdog check into alerts, by comparing it with the last one.
// Pure, so it's tested without network calls.

export type NewAlert = Omit<Alert, "id" | "kitId" | "createdAt" | "readAt">;

const MAX_LOOKALIKES_PER_RUN = 5;
const same = (a: FoundLinks, b: FoundLinks) => JSON.stringify(a) === JSON.stringify(b);

export function listingAlerts(mint: string, official: FoundLinks, previous: ListingResult[], current: ListingResult[]): NewAlert[] {
  const alerts: NewAlert[] = [];
  const firstRun = previous.length === 0;
  for (const c of current) {
    if (c.status === "unavailable") continue;
    const p = previous.find((r) => r.site === c.site);
    const site = SITES[c.site];
    const url = site.url(mint);
    if (c.status === "differs" && (firstRun || !p || p.status !== "differs" || !same(p.found, c.found))) {
      const kind = c.wrong[0];
      alerts.push({
        kind: "wrong-link",
        title: `${site.name} shows the wrong ${LINK_NAME[kind]}`,
        detail: `${site.name} shows ${displayLink(kind, c.found[kind]!)}. Your official ${LINK_NAME[kind]} is ${displayLink(kind, official[kind]!)}. Send them a correction from your takeover kit.`,
        url,
      });
      continue;
    }
    if (firstRun || !p || p.status === "unavailable" || (p.status === c.status && same(p.found, c.found))) continue;
    const detail =
      c.status === "match"
        ? "It now shows all your official links."
        : c.status === "missing"
          ? `It no longer shows your ${c.absent.map((k) => LINK_NAME[k]).join(" or ")}.`
          : c.status === "not-listed"
            ? "Your token isn’t listed there any more."
            : "Its links changed.";
    alerts.push({ kind: "listing-changed", title: `${site.name} changed your token’s listing`, detail, url });
  }
  return alerts;
}

export function lookalikeAlerts(
  official: FoundLinks,
  token: { symbol: string | null; name: string | null },
  lookalikes: Lookalike[],
  seen: string[],
): { alerts: NewAlert[]; seen: string[] } {
  const known = new Set(seen);
  const fresh = lookalikes.filter((l) => !known.has(l.mint)).slice(0, MAX_LOOKALIKES_PER_RUN);
  const alerts = fresh.map((l): NewAlert => {
    const copied = (["x", "website", "telegram"] as LinkKind[]).filter((k) => official[k] && l.links[k] && l.links[k]!.toLowerCase().includes(official[k]!));
    if (copied.length) {
      return {
        kind: "copied-links",
        title: `Another token uses your ${LINK_NAME[copied[0]]}`,
        detail: `${l.name} (${l.symbol}, ${shortAddress(l.mint)}) lists your official ${copied.map((k) => LINK_NAME[k]).join(" and ")}. Warn your community that it isn’t yours.`,
        url: l.url,
      };
    }
    const what = token.symbol && l.symbol.toLowerCase() === token.symbol.toLowerCase() ? "ticker" : "name";
    return {
      kind: "lookalike-token",
      title: `Lookalike token: ${l.symbol}`,
      detail: `${l.name} (${shortAddress(l.mint)}) uses the same ${what} as your token. It isn’t yours, so make sure your community buys the right address.`,
      url: l.url,
    };
  });
  return { alerts, seen: [...known, ...fresh.map((l) => l.mint)] };
}
