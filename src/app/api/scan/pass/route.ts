import type { NextRequest } from "next/server";
import { RECORD_CHAIN } from "@/lib/chain";
import { jsonError, serverError } from "@/lib/kits/api";
import { paymentsEnabled, treasuryAddress } from "@/lib/payments/config";
import { paymentMemo, priceRaw, PRODUCTS, USDC_MINT } from "@/lib/payments/products";
import { addPass, scanAllowance } from "@/lib/payments/scan-pass";
import { checkPayment } from "@/lib/payments/verify";
import { FREE_SCAN_MAX, PASS_SCAN_MAX } from "@/lib/scan";
import { sessionAddress } from "@/lib/session";

// GET: how many tokens this visitor can check at once, and (signed in, with
// payments on) what a scan pass costs and how to pay for it.
export async function GET() {
  try {
    const wallet = await sessionAddress();
    const enabled = paymentsEnabled();
    const { max, activeUntil } = await scanAllowance(wallet);
    const pass = PRODUCTS.scanpass;
    return Response.json({
      max,
      freeMax: FREE_SCAN_MAX,
      passMax: PASS_SCAN_MAX,
      signedIn: !!wallet,
      intent: {
        enabled,
        product: "scanpass",
        name: pass.name,
        usdc: pass.usdc,
        days: pass.days,
        paid: max === PASS_SCAN_MAX,
        activeUntil: activeUntil?.toISOString() ?? null,
        ...(enabled && wallet
          ? { treasury: treasuryAddress(), mint: USDC_MINT[RECORD_CHAIN], amountRaw: priceRaw("scanpass").toString(), memo: paymentMemo("scanpass", wallet) }
          : {}),
      },
    });
  } catch (e) {
    return serverError(e, "We couldn’t load your scan limit.");
  }
}

// POST { signature } after the wallet sends the pass payment. Confirmed on-chain
// before it counts; 202 while it's still confirming.
export async function POST(req: NextRequest) {
  const wallet = await sessionAddress();
  if (!wallet) return jsonError(401, "Sign in with your wallet first.");
  const treasury = treasuryAddress();
  if (!paymentsEnabled() || !treasury) return jsonError(409, "Payments are switched off, so there’s nothing to pay.");
  const body = (await req.json().catch(() => null)) as { signature?: string } | null;
  if (!body?.signature) return jsonError(400, "Send the transaction signature.");
  try {
    const check = await checkPayment(body.signature, { payer: wallet, treasury, product: "scanpass", ref: wallet });
    if (check.status === "pending") return Response.json({ status: "pending" }, { status: 202 });
    if (check.status === "invalid") return jsonError(422, check.reason);
    const activeUntil = await addPass({ signature: body.signature, wallet, amountRaw: check.amountRaw.toString(), chain: RECORD_CHAIN });
    return Response.json({ paid: true, activeUntil: activeUntil.toISOString() });
  } catch (e) {
    return serverError(e, "We couldn’t confirm the payment.");
  }
}
