import type { NextRequest } from "next/server";
import { getEvidenceReport, isValidMint } from "@/lib/report";

// GET /api/report/{mint} returns the report as JSON.
// With ?stream=1 it returns newline-delimited JSON: step events while the report
// builds, then {"type":"report"} (or {"type":"error"}) as the last line.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/report/[mint]">) {
  const { mint } = await ctx.params;
  if (!isValidMint(mint)) {
    return Response.json({ error: "Not a valid Solana mint address" }, { status: 400 });
  }
  if (req.nextUrl.searchParams.get("stream") !== "1") {
    return Response.json(await getEvidenceReport(mint));
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        const report = await getEvidenceReport(mint, (step, state) => send({ type: "step", step, state }));
        send({ type: "report", report });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "Report failed" });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
