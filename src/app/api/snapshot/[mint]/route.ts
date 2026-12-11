import type { NextRequest } from "next/server";
import { heliusApiKey } from "@/lib/config";
import { getSnapshotFile, isValidMint } from "@/lib/report";
import { snapshotXlsx } from "@/lib/snapshot-xlsx";

// Downloads a fresh holder snapshot as CSV. The SHA-256 of the exact bytes is
// returned in a header so the file can be matched to an on-chain record later.
// With ?format=xlsx it's a formatted spreadsheet of the same snapshot instead,
// which names the CSV's hash.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/snapshot/[mint]">) {
  const { mint } = await ctx.params;
  if (!isValidMint(mint)) {
    return Response.json({ error: "Not a valid Solana mint address" }, { status: 400 });
  }
  if (!heliusApiKey()) {
    return Response.json({ error: "Holder snapshots need HELIUS_API_KEY" }, { status: 503 });
  }
  const snapshot = await getSnapshotFile(mint);
  const { csv, sha256, truncated } = snapshot;
  const takenAt = new Date();
  const stamp = takenAt.toISOString().replace(/[:.]/g, "-");
  if (req.nextUrl.searchParams.get("format") === "xlsx") {
    const file = await snapshotXlsx({ ...snapshot, mint, takenAt, csvSha256: sha256 });
    return new Response(new Uint8Array(file), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="holders-${snapshot.symbol ?? mint}-${stamp}.xlsx"`,
        "x-snapshot-sha256": sha256,
        "x-snapshot-truncated": String(truncated),
      },
    });
  }
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="snapshot-${mint}-${stamp}.csv"`,
      "x-snapshot-sha256": sha256,
      "x-snapshot-truncated": String(truncated),
    },
  });
}
