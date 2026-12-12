import type { NextRequest } from "next/server";
import { RECORD_CHAIN } from "@/lib/chain";
import { jsonError, loadOwnedKit } from "@/lib/kits/api";
import { checkMemoTransaction } from "@/lib/kits/onchain";
import { kitStore } from "@/lib/kits/store";
import { paymentRequired, takeoverUnlocked } from "@/lib/payments/access";

// POST { signature } after the lead's wallet sends the memo transaction. The kit
// is marked recorded only once the transaction is confirmed on-chain with the
// right payer and memo. Returns 202 while it's still confirming; the client retries.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/record">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const { kit, lead } = owned;
  if (kit.status === "recorded") return Response.json({ kit });
  if (!kit.memo) return jsonError(409, "Prepare the kit’s fingerprint before recording it.");
  if (!(await takeoverUnlocked(kit))) return paymentRequired();

  const body = (await req.json().catch(() => null)) as { signature?: string } | null;
  if (!body?.signature) return jsonError(400, "Missing the transaction signature.");

  const check = await checkMemoTransaction(body.signature, { lead, memo: kit.memo });
  if (check.status === "pending") return Response.json({ status: "pending" }, { status: 202 });
  if (check.status === "invalid") return jsonError(422, check.reason);

  const updated = await kitStore().update(id, {
    status: "recorded",
    anchorSignature: body.signature,
    anchorChain: RECORD_CHAIN,
    recordedAt: new Date().toISOString(),
  });
  return Response.json({ kit: updated });
}
