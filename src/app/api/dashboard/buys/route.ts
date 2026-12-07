import { requireAccount } from "@/lib/account/current";
import { accountStore } from "@/lib/account/store";
import { getBuysWithPnl } from "@/lib/dashboard-server";
import { jsonError } from "@/lib/kits/api";

// Checked Buys with what each is worth now, in SOL terms.
export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  try {
    return Response.json({ buys: await getBuysWithPnl(await accountStore().listBuys(owned.account.id)) }, { headers: { "cache-control": "no-store" } });
  } catch {
    return jsonError(502, "We couldn’t load your buys right now.");
  }
}
