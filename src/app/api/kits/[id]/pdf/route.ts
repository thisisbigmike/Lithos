import { renderToBuffer } from "@react-pdf/renderer";
import type { NextRequest } from "next/server";
import { createElement } from "react";
import { jsonError } from "@/lib/kits/api";
import { packUrls } from "@/lib/kits/platforms";
import { kitStore } from "@/lib/kits/store";
import { supportTotals } from "@/lib/kits/support";
import { paymentRequired, takeoverUnlocked } from "@/lib/payments/access";
import { EvidencePdf } from "@/lib/pdf/evidence-pdf";
import { sessionAddress } from "@/lib/session";

// The kit's evidence report as a PDF. Public once the kit is recorded, so it can
// be linked from listing requests; drafts only render for their lead.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/pdf">) {
  const { id } = await ctx.params;
  const kit = await kitStore().get(id);
  if (!kit || (kit.status !== "recorded" && kit.lead !== (await sessionAddress()))) return jsonError(404, "We couldn’t find this kit.");
  // Recorded kits were already paid for; a draft's PDF is part of the paid pack.
  if (kit.status !== "recorded" && !(await takeoverUnlocked(kit))) return paymentRequired();

  const [snapshot, t] = await Promise.all([kitStore().getSnapshot(id), kitStore().endorsementTotals(id)]);
  // Support only counts on recorded kits that have a holder snapshot.
  const totals = kit.status === "recorded" && snapshot ? supportTotals(t.signers, t.amountRaw, snapshot.supplyRaw) : null;
  const pdf = await renderToBuffer(
    createElement(EvidencePdf, { kit, totals, urls: packUrls(kit, req.nextUrl.origin), generatedAt: new Date().toISOString() }) as Parameters<typeof renderToBuffer>[0],
  );
  const name = `cto-kit-${(kit.report.token?.symbol ?? "token").replace(/[^A-Za-z0-9]/g, "").toLowerCase() || "token"}-${kit.id}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}
