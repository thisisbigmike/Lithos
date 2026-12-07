import { requireAccount } from "@/lib/account/current";
import { DashboardError, getPortfolio } from "@/lib/dashboard-server";
import { jsonError } from "@/lib/kits/api";

// Every token the signed-in wallet holds, valued and flagged, plus totals.
export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  try {
    return Response.json(await getPortfolio(owned.wallet), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jsonError(e instanceof DashboardError ? 503 : 502, e instanceof DashboardError ? e.message : "We couldn’t load your holdings right now.");
  }
}
