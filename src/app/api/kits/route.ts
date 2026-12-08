import type { NextRequest } from "next/server";
import { jsonError, serverError } from "@/lib/kits/api";
import { EMPTY_LINKS, EMPTY_PACK, newKitId, type Kit, type SupportTotals } from "@/lib/kits/model";
import { kitSummary } from "@/lib/kits/progress";
import { kitStore } from "@/lib/kits/store";
import { supportTotals } from "@/lib/kits/support";
import { buildKitEvidence, isValidMint } from "@/lib/report";
import { sessionAddress } from "@/lib/session";

// Support only counts on recorded kits that have a holder snapshot.
async function supportFor(kit: Kit): Promise<SupportTotals | null> {
  if (kit.status !== "recorded") return null;
  const [snapshot, t] = await Promise.all([kitStore().getSnapshotInfo(kit.id), kitStore().endorsementTotals(kit.id)]);
  return snapshot ? supportTotals(t.signers, t.amountRaw, snapshot.supplyRaw) : null;
}

// GET /api/kits lists the signed-in lead's kits as summaries, most recently updated first.
// GET /api/kits?mint=… returns the lead's kit for that token, or { kit: null }.
export async function GET(req: NextRequest) {
  const lead = await sessionAddress();
  if (!lead) return jsonError(401, "Connect the lead wallet first.");
  const mint = req.nextUrl.searchParams.get("mint");
  if (!mint) {
    try {
      const kits = await kitStore().listByLead(lead);
      const summaries = await Promise.all(kits.map(async (kit) => kitSummary(kit, await supportFor(kit))));
      return Response.json({ kits: summaries }, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      return serverError(e, "We couldn’t load your kits.");
    }
  }
  if (!isValidMint(mint)) return jsonError(400, "Not a valid Solana token address.");
  return Response.json({ kit: await kitStore().findByLead(lead, mint) });
}

// POST /api/kits { mint } starts a kit, freezing the current evidence report into it.
// A lead has one kit per token, so calling it again returns the existing kit.
export async function POST(req: NextRequest) {
  const lead = await sessionAddress();
  if (!lead) return jsonError(401, "Connect the lead wallet first.");
  const body = (await req.json().catch(() => null)) as { mint?: string } | null;
  const mint = body?.mint ?? "";
  if (!isValidMint(mint)) return jsonError(400, "Not a valid Solana token address.");

  const existing = await kitStore().findByLead(lead, mint);
  if (existing) return Response.json({ kit: existing });

  const { report, snapshot } = await buildKitEvidence(mint);
  if (!report.token) return jsonError(422, "We couldn’t read this token. Check the address and try again.");
  const now = new Date().toISOString();
  const kit: Kit = {
    id: newKitId(),
    mint,
    lead,
    status: "draft",
    links: EMPTY_LINKS,
    description: "",
    context: "",
    report,
    pack: EMPTY_PACK,
    packSha256: null,
    memo: null,
    anchorSignature: null,
    anchorChain: null,
    recordedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const created = await kitStore().create(kit);
  // Another request may have created the kit first; only store this snapshot for our own kit.
  if (snapshot && created.id === kit.id) await kitStore().saveSnapshot({ ...snapshot, kitId: kit.id });
  return Response.json({ kit: created }, { status: 201 });
}
