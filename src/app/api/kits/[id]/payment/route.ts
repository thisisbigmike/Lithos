import type { NextRequest } from "next/server";
import { RECORD_CHAIN } from "@/lib/chain";
import { jsonError, loadOwnedKit, serverError } from "@/lib/kits/api";
import { paymentsEnabled, treasuryAddress } from "@/lib/payments/config";
import { paymentMemo, priceRaw, PRODUCTS, USDC_MINT, type Product } from "@/lib/payments/products";
import { paymentsFor, savePayment } from "@/lib/payments/store";
import { checkPayment } from "@/lib/payments/verify";
import { extendWatchdog, getWatchdog } from "@/lib/watchdog/store";

const isProduct = (x: unknown): x is Exclude<Product, "scanpass"> => x === "takeover" || x === "watchdog";

// GET ?product=takeover|watchdog: what to pay and whether it's paid.
export async function GET(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/payment">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const product = req.nextUrl.searchParams.get("product");
  if (!isProduct(product)) return jsonError(400, "Pick takeover or watchdog.");
  try {
    const enabled = paymentsEnabled();
    const paid = enabled ? (await paymentsFor(id, product)).length > 0 : true;
    const watchdog = product === "watchdog" ? await getWatchdog(id) : null;
    return Response.json({
      enabled,
      product,
      name: PRODUCTS[product].name,
      usdc: PRODUCTS[product].usdc,
      days: PRODUCTS[product].days,
      paid,
      activeUntil: watchdog?.activeUntil?.toISOString() ?? null,
      ...(enabled
        ? { treasury: treasuryAddress(), mint: USDC_MINT[RECORD_CHAIN], amountRaw: priceRaw(product).toString(), memo: paymentMemo(product, id) }
        : {}),
    });
  } catch (e) {
    return serverError(e, "We couldn’t load the payment.");
  }
}

// POST { product, signature } after the wallet sends the USDC payment. Confirmed
// on-chain before it counts; 202 while it's still confirming.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/payment">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const { lead } = owned;
  const treasury = treasuryAddress();
  if (!paymentsEnabled() || !treasury) return jsonError(409, "Payments are switched off, so there’s nothing to pay.");
  const body = (await req.json().catch(() => null)) as { product?: unknown; signature?: string } | null;
  if (!body?.signature || !isProduct(body.product)) return jsonError(400, "Send the product and the transaction signature.");
  const product = body.product;

  try {
    const check = await checkPayment(body.signature, { payer: lead, treasury, product, ref: id });
    if (check.status === "pending") return Response.json({ status: "pending" }, { status: 202 });
    if (check.status === "invalid") return jsonError(422, check.reason);
    const fresh = await savePayment({ signature: body.signature, kitId: id, product, payer: lead, amountRaw: check.amountRaw.toString(), chain: RECORD_CHAIN });
    if (fresh && product === "watchdog") await extendWatchdog(id, PRODUCTS.watchdog.days!);
    const watchdog = product === "watchdog" ? await getWatchdog(id) : null;
    return Response.json({ paid: true, activeUntil: watchdog?.activeUntil?.toISOString() ?? null });
  } catch (e) {
    return serverError(e, "We couldn’t confirm the payment.");
  }
}
