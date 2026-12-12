import type { NextRequest } from "next/server";
import { jsonError, loadOwnedKit } from "@/lib/kits/api";
import { memoFor, packFingerprint } from "@/lib/kits/fingerprint";
import { DESCRIPTION_MIN } from "@/lib/kits/model";
import { kitStore } from "@/lib/kits/store";
import { paymentRequired, takeoverUnlocked } from "@/lib/payments/access";

// Computes the pack fingerprint and the memo to record. The wizard calls this
// right before the lead signs, so the memo always matches the saved kit.
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/kits/[id]/prepare">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const { kit } = owned;
  if (kit.status === "recorded") return Response.json({ kit });
  if (!(await takeoverUnlocked(kit))) return paymentRequired();
  if (!kit.links.x && !kit.links.telegram) return jsonError(422, "Add your official links first.");
  if (kit.description.length < DESCRIPTION_MIN) return jsonError(422, "Add a short project description first.");

  const sha256 = await packFingerprint(kit);
  const updated = await kitStore().update(id, { packSha256: sha256, memo: memoFor(kit, sha256) });
  return Response.json({ kit: updated });
}
