import type { NextRequest } from "next/server";
import { jsonError, loadOwnedKit, serverError } from "@/lib/kits/api";
import { paymentsEnabled } from "@/lib/payments/config";
import { PRODUCTS } from "@/lib/payments/products";
import { telegramBotUsername, telegramStartCode } from "@/lib/watchdog/notify";
import { checkKitNow } from "@/lib/watchdog/run";
import { alertsFor, extendWatchdog, getWatchdog, toState, upsertWatchdog } from "@/lib/watchdog/store";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function view(kitId: string) {
  const [row, alerts] = await Promise.all([getWatchdog(kitId), alertsFor([kitId], 30)]);
  const bot = telegramBotUsername();
  return {
    watchdog: toState(row, kitId),
    alerts,
    paymentsEnabled: paymentsEnabled(),
    telegramLink: bot ? `https://t.me/${bot}?start=${telegramStartCode(kitId)}` : null,
    emailAvailable: !!(process.env.RESEND_API_KEY && process.env.ALERTS_FROM_EMAIL),
  };
}

// GET: the kit's Watchdog, its latest results and alerts.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/kits/[id]/watchdog">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  try {
    return Response.json(await view(id));
  } catch (e) {
    return serverError(e, "We couldn’t load Watchdog.");
  }
}

// POST { action: "start" }: starts 30 days of Watchdog for free while payments
// are off (paid starts go through /payment), then runs the first check.
// PATCH { email }: where to send alert emails (empty to stop).
export async function POST(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/watchdog">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const { kit } = owned;
  const body = (await req.json().catch(() => null)) as { action?: string } | null;
  if (body?.action !== "start") return jsonError(400, "Unknown action.");
  if (!kit.links.website && !kit.links.x && !kit.links.telegram) return jsonError(422, "Add your official links first, so Watchdog knows what to check.");
  if (paymentsEnabled()) return Response.json({ error: "Pay for Watchdog to start it.", payment: "watchdog" }, { status: 402 });
  try {
    const row = await getWatchdog(id);
    if (!row?.activeUntil || row.activeUntil < new Date()) await extendWatchdog(id, PRODUCTS.watchdog.days!);
    await checkKitNow(kit, req.nextUrl.origin);
    return Response.json(await view(id));
  } catch (e) {
    return serverError(e, "We couldn’t start Watchdog.");
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/watchdog">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  const body = (await req.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim() ?? "";
  if (email && !EMAIL.test(email)) return jsonError(422, "That doesn’t look like an email address.");
  try {
    await upsertWatchdog(id, { email: email || null });
    return Response.json(await view(id));
  } catch (e) {
    return serverError(e, "We couldn’t save your email.");
  }
}
