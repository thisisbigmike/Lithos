import { connection, type NextRequest } from "next/server";
import { currentAccount, requireAccount } from "@/lib/account/current";
import type { AccountSettings } from "@/lib/account/model";
import { accountStore } from "@/lib/account/store";
import { isExplorer } from "@/lib/explorer";
import { jsonError, serverError } from "@/lib/kits/api";
import { checkBuyAmount, checkSlippage, isPriority } from "@/lib/swap";

// The signed-in account, or { account: null } when signed out.
export async function GET() {
  await connection();
  try {
    const current = await currentAccount();
    return Response.json(current ?? { account: null, wallet: null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return serverError(e, "We couldn’t load your account.");
  }
}

// Update settings. Send only the keys that change:
// { settings: { defaultBuySol?, slippageBps?, priority?, explorer? } }.
export async function PATCH(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { settings?: Partial<Record<keyof AccountSettings, unknown>> } | null;
  const change = body?.settings ?? {};
  const next: AccountSettings = { ...owned.account.settings };

  if ("defaultBuySol" in change) {
    const sol = change.defaultBuySol === null ? null : Number(change.defaultBuySol);
    if (sol !== null && checkBuyAmount(sol)) return jsonError(422, checkBuyAmount(sol)!);
    next.defaultBuySol = sol;
  }
  if ("slippageBps" in change) {
    const bps = change.slippageBps === null ? null : Number(change.slippageBps);
    if (bps !== null && checkSlippage(bps)) return jsonError(422, checkSlippage(bps)!);
    next.slippageBps = bps;
  }
  if ("priority" in change) {
    if (!isPriority(change.priority)) return jsonError(422, "Pick Normal, Fast or Turbo.");
    next.priority = change.priority;
  }
  if ("explorer" in change) {
    if (!isExplorer(change.explorer)) return jsonError(422, "Pick one of the listed explorers.");
    next.explorer = change.explorer;
  }

  try {
    const account = await accountStore().updateSettings(owned.account.id, next);
    return Response.json({ account });
  } catch (e) {
    return serverError(e, "We couldn’t save your settings.");
  }
}
