import "server-only";
import type { Kit } from "../kits/model";
import { paymentsEnabled } from "./config";
import { paymentsFor } from "./store";

// Whether a kit's paid steps (the on-chain fingerprint, the listing-site
// requests and the PDF) are open: always while payments are off, otherwise once
// the takeover pack is paid for.
export async function takeoverUnlocked(kit: Kit): Promise<boolean> {
  if (!paymentsEnabled()) return true;
  return (await paymentsFor(kit.id, "takeover")).length > 0;
}

export function paymentRequired(): Response {
  return Response.json({ error: "Pay for the takeover pack to unlock this step.", payment: "takeover" }, { status: 402 });
}
