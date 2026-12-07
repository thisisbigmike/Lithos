import { connection } from "next/server";
import { jsonError } from "@/lib/kits/api";
import { issueNonce } from "@/lib/session";

// A one-time value the wallet signs, so an old signature can't be replayed.
export async function GET() {
  // Per request, never prerendered; outside the try so Next's own signal isn't swallowed.
  await connection();
  try {
    return Response.json({ nonce: await issueNonce() }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    // Usually SESSION_SECRET missing in production; say so in JSON instead of an empty 500.
    console.error("Sign-in nonce failed:", e);
    return jsonError(500, "Sign-in isn’t set up on this server yet. Try again later.");
  }
}
