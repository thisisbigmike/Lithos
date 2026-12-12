import type { NextRequest } from "next/server";
import { jsonError, loadOwnedKit, serverError } from "@/lib/kits/api";
import { checkKitNow } from "@/lib/watchdog/run";
import { alertsFor, getWatchdog, toState } from "@/lib/watchdog/store";

const MIN_GAP_MS = 10 * 60 * 1000;

// POST: runs a Watchdog check now, at most once every ten minutes.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/watchdog/check">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  try {
    const row = await getWatchdog(id);
    if (!row?.activeUntil || row.activeUntil < new Date()) return jsonError(409, "Start Watchdog first.");
    if (row.lastCheckedAt && Date.now() - row.lastCheckedAt.getTime() < MIN_GAP_MS) {
      return jsonError(429, "Watchdog checked a few minutes ago. Try again in a little while.");
    }
    await checkKitNow(owned.kit, req.nextUrl.origin);
    const [fresh, alerts] = await Promise.all([getWatchdog(id), alertsFor([id], 30)]);
    return Response.json({ watchdog: toState(fresh, id), alerts });
  } catch (e) {
    return serverError(e, "The check didn’t finish. Try again in a minute.");
  }
}
