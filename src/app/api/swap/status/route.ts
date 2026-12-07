import { createSolanaRpc, signature as toSignature } from "@solana/kit";
import type { NextRequest } from "next/server";
import { solanaRpcUrl } from "@/lib/config";
import { jsonError } from "@/lib/kits/api";

// Whether a sent buy has landed: "pending", "confirmed" or "failed".
export async function GET(req: NextRequest) {
  const sig = req.nextUrl.searchParams.get("sig") ?? "";
  let parsed;
  try {
    parsed = toSignature(sig);
  } catch {
    return jsonError(400, "Not a transaction signature.");
  }
  const rpc = createSolanaRpc(solanaRpcUrl());
  const { value } = await rpc.getSignatureStatuses([parsed]).send();
  const s = value[0];
  const status = !s ? "pending" : s.err ? "failed" : s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized" ? "confirmed" : "pending";
  return Response.json({ status }, { headers: { "cache-control": "no-store" } });
}
