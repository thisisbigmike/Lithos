import { requireAccount } from "@/lib/account/current";
import { accountStore } from "@/lib/account/store";
import { getWatchPrices } from "@/lib/dashboard-server";
import { jsonError } from "@/lib/kits/api";

// The watchlist with live prices, 24h change and liquidity.
export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  try {
    return Response.json({ items: await getWatchPrices(await accountStore().listWatch(owned.account.id)) }, { headers: { "cache-control": "no-store" } });
  } catch {
    return jsonError(502, "We couldn’t load prices right now.");
  }
}
