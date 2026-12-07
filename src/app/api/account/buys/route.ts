import { createSolanaRpc, isAddress, signature as toSignature } from "@solana/kit";
import type { NextRequest } from "next/server";
import { requireAccount } from "@/lib/account/current";
import { cleanLabel } from "@/lib/account/model";
import { accountStore } from "@/lib/account/store";
import { solanaRpcUrl } from "@/lib/config";
import { jsonError } from "@/lib/kits/api";

export async function GET() {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  return Response.json({ buys: await accountStore().listBuys(owned.account.id) }, { headers: { "cache-control": "no-store" } });
}

// Save a Checked Buy to the account's history: { signature, mint, sol, outAmount, symbol? }.
// Only saved when the transaction succeeded on-chain and was paid by the signed-in wallet.
export async function POST(req: NextRequest) {
  const owned = await requireAccount();
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { signature?: string; mint?: string; sol?: number; outAmount?: number; symbol?: string } | null;
  let sig;
  try {
    sig = toSignature(body?.signature ?? "");
  } catch {
    return jsonError(400, "Not a transaction signature.");
  }
  if (!body?.mint || !isAddress(body.mint)) return jsonError(400, "Not a Solana token address.");

  const rpc = createSolanaRpc(solanaRpcUrl());
  const tx = await rpc.getTransaction(sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }).send();
  if (!tx) return jsonError(409, "That transaction isn’t confirmed yet.");
  if (tx.meta?.err) return jsonError(422, "That transaction failed on-chain.");
  const payer = tx.transaction.message.accountKeys[0]?.pubkey;
  if (payer !== owned.wallet) return jsonError(403, "That transaction wasn’t made by your wallet.");

  await accountStore().addBuy(owned.account.id, {
    signature: sig,
    mint: body.mint,
    symbol: cleanLabel(body.symbol),
    sol: Math.max(0, Number(body.sol) || 0),
    outAmount: Math.max(0, Number(body.outAmount) || 0),
    at: tx.blockTime ? new Date(Number(tx.blockTime) * 1000).toISOString() : new Date().toISOString(),
  });
  return Response.json({ ok: true });
}
