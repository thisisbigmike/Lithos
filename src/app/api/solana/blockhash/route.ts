import { recordRpc } from "@/lib/kits/onchain";

// Latest blockhash for the recording chain, so the browser can build the memo
// transaction without holding an RPC key.
export async function GET() {
  const { value } = await recordRpc().getLatestBlockhash({ commitment: "confirmed" }).send();
  return Response.json(
    { blockhash: value.blockhash, lastValidBlockHeight: value.lastValidBlockHeight.toString() },
    { headers: { "cache-control": "no-store" } },
  );
}
