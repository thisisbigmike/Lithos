import type { NextRequest } from "next/server";
import { jsonError, loadOwnedKit } from "@/lib/kits/api";
import { CONTEXT_MAX, DESCRIPTION_MAX, DESCRIPTION_MIN, normalizeLinks, type Kit, type LinksInput } from "@/lib/kits/model";
import { kitStore } from "@/lib/kits/store";
import { buildKitEvidence } from "@/lib/report";
import { sessionAddress } from "@/lib/session";

// Recorded kits are public; drafts only show to their lead.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/kits/[id]">) {
  const { id } = await ctx.params;
  const kit = await kitStore().get(id);
  if (!kit) return jsonError(404, "We couldn’t find this kit.");
  if (kit.status !== "recorded" && kit.lead !== (await sessionAddress())) return jsonError(404, "We couldn’t find this kit.");
  return Response.json({ kit });
}

type PatchBody = { links?: LinksInput; description?: string; context?: string; refreshReport?: boolean };

// Updates a draft. Any change clears the prepared fingerprint, since the pack changed.
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/kits/[id]">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  if (owned.kit.status === "recorded") return jsonError(409, "This kit is already recorded on Solana and can’t change.");

  const body = ((await req.json().catch(() => null)) ?? {}) as PatchBody;
  const patch: Partial<Kit> = { packSha256: null, memo: null };

  if (body.links !== undefined || body.description !== undefined) {
    const { links, errors } = normalizeLinks(body.links ?? {});
    const description = (body.description ?? "").trim();
    if (description.length < DESCRIPTION_MIN) errors.description = `Write at least ${DESCRIPTION_MIN} characters about the project.`;
    if (description.length > DESCRIPTION_MAX) errors.description = `Keep it under ${DESCRIPTION_MAX} characters.`;
    if (Object.keys(errors).length > 0) return jsonError(422, "Some fields need fixing.", { errors });
    patch.links = links;
    patch.description = description;
  }
  if (body.context !== undefined) {
    const context = body.context.trim();
    if (context.length > CONTEXT_MAX) return jsonError(422, `Keep the context under ${CONTEXT_MAX} characters.`);
    patch.context = context;
  }
  if (body.refreshReport) {
    const { report, snapshot } = await buildKitEvidence(owned.kit.mint);
    if (!report.token) return jsonError(502, "We couldn’t refresh the evidence right now. Try again in a minute.");
    patch.report = report;
    if (snapshot) await kitStore().saveSnapshot({ ...snapshot, kitId: id });
  }
  return Response.json({ kit: await kitStore().update(id, patch) });
}
