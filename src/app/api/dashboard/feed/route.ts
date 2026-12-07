import { requireAccount } from "@/lib/account/current";
import { accountStore } from "@/lib/account/store";
import { DashboardError, getFeed } from "@/lib/dashboard-server";
import { jsonError } from "@/lib/kits/api";

// Latest trades from wallets the account follows, each token flagged.
export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  try {
    const follows = await accountStore().listFollows(owned.account.id);
    return Response.json({ items: await getFeed(owned.account.id, follows), following: follows.length }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return jsonError(e instanceof DashboardError ? 503 : 502, e instanceof DashboardError ? e.message : "We couldn’t load the whale feed right now.");
  }
}
