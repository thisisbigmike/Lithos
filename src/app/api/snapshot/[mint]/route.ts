import type { NextRequest } from "next/server";
import { heliusApiKey } from "@/lib/config";
import { getSnapshotCsv, isValidMint } from "@/lib/report";

// Downloads a fresh holder snapshot as CSV. The SHA-256 of the exact bytes is
// returned in a header so the file can be matched to an on-chain record later.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/snapshot/[mint]">) {
  const { mint } = await ctx.params;
  if (!isValidMint(mint)) {
    return Response.json({ error: "Not a valid Solana mint address" }, { status: 400 });
  }
  if (!heliusApiKey()) {
    return Response.json({ error: "Holder snapshots need HELIUS_API_KEY" }, { status: 503 });
  }
  const { csv, sha256, truncated } = await getSnapshotCsv(mint);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="snapshot-${mint}-${stamp}.csv"`,
      "x-snapshot-sha256": sha256,
      "x-snapshot-truncated": String(truncated),
    },
  });
}
