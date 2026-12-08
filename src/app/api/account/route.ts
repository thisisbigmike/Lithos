import { connection, type NextRequest } from "next/server";
import { currentAccount, requireAccount } from "@/lib/account/current";
import { accountStore } from "@/lib/account/store";
import { jsonError, serverError } from "@/lib/kits/api";
import { checkBuyAmount } from "@/lib/swap";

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

// Update settings: { settings: { defaultBuySol: number | null } }.
export async function PATCH(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { settings?: { defaultBuySol?: number | null } } | null;
  const sol = body?.settings?.defaultBuySol ?? null;
  if (sol !== null && checkBuyAmount(Number(sol))) return jsonError(422, checkBuyAmount(Number(sol))!);
  const account = await accountStore().updateSettings(owned.account.id, { defaultBuySol: sol === null ? null : Number(sol) });
  return Response.json({ account });
}
