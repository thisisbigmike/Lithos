import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { requireAccount } from "@/lib/account/current";
import { cleanLabel, WATCH_LIMIT } from "@/lib/account/model";
import { accountStore } from "@/lib/account/store";
import { jsonError } from "@/lib/kits/api";

export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  return Response.json({ items: await accountStore().listWatch(owned.account.id) }, { headers: { "cache-control": "no-store" } });
}

// Add a token: { mint, symbol?, name? }. Symbol and name are only for display.
export async function POST(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { mint?: string; symbol?: string; name?: string } | null;
  if (!body?.mint || !isAddress(body.mint)) return jsonError(400, "Not a Solana token address.");
  const store = accountStore();
  const items = await store.listWatch(owned.account.id);
  if (!items.some((i) => i.mint === body.mint) && items.length >= WATCH_LIMIT) return jsonError(422, `Your watchlist is full (${WATCH_LIMIT} tokens). Remove one first.`);
  await store.addWatch(owned.account.id, { mint: body.mint, symbol: cleanLabel(body.symbol), name: cleanLabel(body.name), addedAt: new Date().toISOString() });
  return Response.json({ items: await store.listWatch(owned.account.id) });
}

export async function DELETE(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const mint = req.nextUrl.searchParams.get("mint") ?? "";
  await accountStore().removeWatch(owned.account.id, mint);
  return Response.json({ items: await accountStore().listWatch(owned.account.id) });
}
