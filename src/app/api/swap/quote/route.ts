import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/kits/api";
import { checkBuyAmount, SOL_MINT } from "@/lib/swap";
import { quoteBuy, SwapError } from "@/lib/swap-server";

// A live Jupiter quote for buying `mint` with `sol` SOL. Read-only: nothing is signed or sent.
export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint") ?? "";
  const sol = Number(req.nextUrl.searchParams.get("sol"));
  if (!isAddress(mint) || mint === SOL_MINT) return jsonError(400, "Not a token you can buy with SOL.");
  const amountError = checkBuyAmount(sol);
  if (amountError) return jsonError(400, amountError);
  try {
    return Response.json({ quote: await quoteBuy(mint, sol) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof SwapError) return jsonError(e.status, e.message);
    return jsonError(502, "We couldn’t get a price right now. Try again in a moment.");
  }
}
