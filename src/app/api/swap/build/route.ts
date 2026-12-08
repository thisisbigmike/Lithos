import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/kits/api";
import { checkBuyAmount, checkSlippage, DEFAULT_PRIORITY, isPriority, SOL_MINT, simulationMessage } from "@/lib/swap";
import { buildBuy, SwapError } from "@/lib/swap-server";

// Builds an unsigned buy transaction for the buyer's wallet to sign and send.
// Jupiter simulates it first; a swap that would fail is stopped here, before the wallet opens.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { mint?: string; sol?: number; user?: string; slippageBps?: number | null; priority?: string } | null;
  const mint = body?.mint ?? "";
  const user = body?.user ?? "";
  const sol = Number(body?.sol);
  if (!isAddress(mint) || mint === SOL_MINT) return jsonError(400, "Not a token you can buy with SOL.");
  if (!isAddress(user)) return jsonError(400, "Connect a wallet first.");
  const amountError = checkBuyAmount(sol);
  if (amountError) return jsonError(400, amountError);
  const slippageBps = body?.slippageBps == null ? null : Number(body.slippageBps);
  if (slippageBps !== null && checkSlippage(slippageBps)) return jsonError(400, checkSlippage(slippageBps)!);
  const priority = isPriority(body?.priority) ? body.priority : DEFAULT_PRIORITY;
  try {
    const built = await buildBuy(mint, sol, user, { slippageBps, priority });
    const problem = simulationMessage(built.simulationError);
    if (problem) return jsonError(422, problem);
    return Response.json({ transaction: built.transaction, quote: built.quote }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SwapError) return jsonError(e.status, e.message);
    return jsonError(502, "We couldn’t prepare the swap right now. Try again in a moment.");
  }
}
