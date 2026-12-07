import { isAddress } from "@solana/kit";
import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/kits/api";
import { startSession, takeNonce } from "@/lib/session";
import { checkSignInFields, parseSignInMessage } from "@/lib/sign-in";
import { verifyWalletSignature } from "@/lib/wallet-signature";

// Verifies a signed sign-in message and starts a session for that wallet.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { address?: string; message?: string; signature?: string } | null;
  if (!body?.address || !body.message || !body.signature || !isAddress(body.address)) {
    return jsonError(400, "Missing wallet address, message or signature.");
  }
  const nonce = await takeNonce();
  const fields = parseSignInMessage(body.message);
  if (!fields) return jsonError(400, "The sign-in message was changed. Try again.");
  if (!nonce) return jsonError(400, "The sign-in request expired. Try again.");

  const origin = req.headers.get("origin") ?? req.nextUrl.origin;
  const problem = checkSignInFields(fields, { address: body.address, origin, nonce, now: Date.now() });
  if (problem) return jsonError(400, problem);
  if (!(await verifyWalletSignature(body.address, body.message, body.signature))) {
    return jsonError(401, "The signature doesn’t match this wallet.");
  }

  await startSession(body.address);
  return Response.json({ address: body.address });
}
