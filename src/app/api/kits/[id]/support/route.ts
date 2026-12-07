import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/kits/api";
import type { Kit } from "@/lib/kits/model";
import { kitStore } from "@/lib/kits/store";
import { checkSupportMessage, snapshotBalance, supportMessage, supportTotals } from "@/lib/kits/support";
import { formatUnits, percentOf } from "@/lib/snapshot";
import { verifyWalletSignature } from "@/lib/wallet-signature";

async function recordedKit(id: string): Promise<Kit | Response> {
  const kit = await kitStore().get(id);
  if (!kit) return jsonError(404, "We couldn’t find this kit.");
  if (kit.status !== "recorded") return jsonError(409, "Holder support opens once the kit is recorded on Solana.");
  return kit;
}

async function totalsFor(kit: Kit, supplyRaw: string | null) {
  const t = await kitStore().endorsementTotals(kit.id);
  return supportTotals(t.signers, t.amountRaw, supplyRaw);
}

// GET: support totals. With ?wallet=…, also that wallet's snapshot balance,
// whether it already signed, and the exact message to sign now.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/support">) {
  const { id } = await ctx.params;
  const kit = await recordedKit(id);
  if (kit instanceof Response) return kit;
  const snapshot = await kitStore().getSnapshot(id);
  const totals = await totalsFor(kit, snapshot?.supplyRaw ?? null);
  const wallet = req.nextUrl.searchParams.get("wallet");
  const headers = { "cache-control": "no-store" };
  if (!wallet) return Response.json({ open: snapshot !== null, totals }, { headers });
  if (!isAddress(wallet)) return jsonError(400, "Not a valid wallet address.");

  const balance = snapshot ? snapshotBalance(snapshot.csv, wallet) : 0n;
  const endorsement = await kitStore().getEndorsement(id, wallet);
  return Response.json(
    {
      open: snapshot !== null,
      totals,
      holder: {
        inSnapshot: balance > 0n,
        amount: snapshot ? formatUnits(balance, snapshot.decimals) : "0",
        pct: snapshot?.supplyRaw ? percentOf(balance, BigInt(snapshot.supplyRaw)) : null,
      },
      signedAt: endorsement?.createdAt ?? null,
      message: supportMessage(kit, new Date()),
      snapshotTakenAt: snapshot?.takenAt ?? null,
    },
    { headers },
  );
}

// POST { wallet, message, signature }: records a holder's signed support.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/support">) {
  const { id } = await ctx.params;
  const kit = await recordedKit(id);
  if (kit instanceof Response) return kit;
  const snapshot = await kitStore().getSnapshot(id);
  if (!snapshot) return jsonError(409, "This kit has no holder snapshot, so support can’t be counted.");

  const body = (await req.json().catch(() => null)) as { wallet?: string; message?: string; signature?: string } | null;
  if (!body?.wallet || !body.message || !body.signature || !isAddress(body.wallet)) {
    return jsonError(400, "Missing wallet, message or signature.");
  }
  const problem = checkSupportMessage(kit, body.message, Date.now());
  if (problem) return jsonError(400, problem);
  if (!(await verifyWalletSignature(body.wallet, body.message, body.signature))) {
    return jsonError(401, "The signature doesn’t match this wallet.");
  }
  const balance = snapshotBalance(snapshot.csv, body.wallet);
  if (balance === 0n) {
    const symbol = kit.report.token?.symbol ?? "this token";
    return jsonError(422, `Your wallet didn’t hold ${symbol} when the snapshot was taken, so your signature can’t be counted.`);
  }

  const endorsement = await kitStore().addEndorsement({
    kitId: id,
    wallet: body.wallet,
    message: body.message,
    signature: body.signature,
    amountRaw: balance.toString(),
    createdAt: new Date().toISOString(),
  });
  return Response.json({ signedAt: endorsement.createdAt, totals: await totalsFor(kit, snapshot.supplyRaw) });
}
