import "server-only";
import { randomUUID } from "node:crypto";
import type { Kit } from "../kits/model";
import { kitStore } from "../kits/store";
import { lookalikeAlerts, listingAlerts, type NewAlert } from "./check";
import { compareListing, officialOf, type ListingResult, type SiteId } from "./model";
import { notify } from "./notify";
import { fetchListings, findLookalikes } from "./sources";
import { addAlerts, activeWatchdogs, getWatchdog, saveCheck, type WatchdogRow } from "./store";

// One Watchdog check for one kit: ask every listing site, look for lookalike
// tokens, save the results, and send what changed.
export async function checkKit(kit: Kit, row: WatchdogRow | null, origin: string): Promise<{ results: ListingResult[]; alerts: NewAlert[] }> {
  const official = officialOf(kit.links);
  const token = { symbol: kit.report.token?.symbol ?? null, name: kit.report.token?.name ?? null };
  const [listed, lookalikes] = await Promise.all([fetchListings(kit.mint), findLookalikes(kit.mint, token.symbol, token.name)]);
  const results = (Object.keys(listed) as SiteId[]).map((site) => compareListing(site, official, listed[site]));

  const alerts = listingAlerts(kit.mint, official, row?.results ?? [], results);
  let seen = row?.seenLookalikes ?? [];
  if (lookalikes !== "unavailable") {
    const found = lookalikeAlerts(official, token, lookalikes, seen);
    alerts.push(...found.alerts);
    seen = found.seen;
  }

  await saveCheck(kit.id, results, seen);
  await addAlerts(alerts.map((a) => ({ ...a, id: randomUUID(), kitId: kit.id })));
  if (row) await notify(row, token.symbol ?? kit.mint, alerts, `${origin}/kit/${kit.id}`);
  return { results, alerts };
}

// The daily run over every active Watchdog, a few at a time.
export async function runAll(origin: string): Promise<{ checked: number; alerts: number; failed: number }> {
  const rows = await activeWatchdogs();
  let alerts = 0;
  let failed = 0;
  for (let i = 0; i < rows.length; i += 3) {
    await Promise.all(
      rows.slice(i, i + 3).map(async (row) => {
        try {
          const kit = await kitStore().get(row.kitId);
          if (!kit) return;
          alerts += (await checkKit(kit, row, origin)).alerts.length;
        } catch (e) {
          failed++;
          console.error(`Watchdog check failed for kit ${row.kitId}`, e);
        }
      }),
    );
  }
  return { checked: rows.length, alerts, failed };
}

export async function checkKitNow(kit: Kit, origin: string) {
  return checkKit(kit, await getWatchdog(kit.id), origin);
}
