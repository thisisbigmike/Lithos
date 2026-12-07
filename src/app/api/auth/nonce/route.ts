import { issueNonce } from "@/lib/session";

// A one-time value the wallet signs, so an old signature can't be replayed.
export async function GET() {
  return Response.json({ nonce: await issueNonce() }, { headers: { "cache-control": "no-store" } });
}
