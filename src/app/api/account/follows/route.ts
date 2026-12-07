import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { requireAccount } from "@/lib/account/current";
import { cleanLabel, FOLLOW_LIMIT } from "@/lib/account/model";
import { accountStore } from "@/lib/account/store";
import { jsonError } from "@/lib/kits/api";

export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  return Response.json({ follows: await accountStore().listFollows(owned.account.id) }, { headers: { "cache-control": "no-store" } });
}

// Follow a wallet: { wallet, label? }. Following again updates the label.
export async function POST(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { wallet?: string; label?: string } | null;
  if (!body?.wallet || !isAddress(body.wallet)) return jsonError(400, "Not a Solana wallet address.");
  if (body.wallet === owned.wallet) return jsonError(422, "That’s your own wallet.");
  const store = accountStore();
  const list = await store.listFollows(owned.account.id);
  if (!list.some((f) => f.wallet === body.wallet) && list.length >= FOLLOW_LIMIT) return jsonError(422, `You follow ${FOLLOW_LIMIT} wallets already. Unfollow one first.`);
  await store.addFollow(owned.account.id, { wallet: body.wallet, label: cleanLabel(body.label), addedAt: new Date().toISOString() });
  return Response.json({ follows: await store.listFollows(owned.account.id) });
}

export async function DELETE(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  await accountStore().removeFollow(owned.account.id, req.nextUrl.searchParams.get("wallet") ?? "");
  return Response.json({ follows: await accountStore().listFollows(owned.account.id) });
}
