import { serverError } from "@/lib/kits/api";
import { kitStore } from "@/lib/kits/store";
import { sessionAddress } from "@/lib/session";
import { alertsFor, markRead } from "@/lib/watchdog/store";

async function leadKits(): Promise<{ id: string; symbol: string | null }[] | null> {
  const lead = await sessionAddress();
  if (!lead) return null;
  return (await kitStore().listByLead(lead)).map((k) => ({ id: k.id, symbol: k.report.token?.symbol ?? null }));
}

// GET: Watchdog alerts for every kit the signed-in wallet leads, newest first.
export async function GET() {
  try {
    const kits = await leadKits();
    if (!kits) return Response.json({ alerts: [], unread: 0 });
    const alerts = await alertsFor(kits.map((k) => k.id));
    const symbols = Object.fromEntries(kits.map((k) => [k.id, k.symbol]));
    return Response.json({ alerts: alerts.map((a) => ({ ...a, symbol: symbols[a.kitId] ?? null })), unread: alerts.filter((a) => !a.readAt).length });
  } catch (e) {
    return serverError(e, "We couldn’t load your alerts.");
  }
}

// POST: marks them all read.
export async function POST() {
  try {
    const kits = await leadKits();
    if (kits) await markRead(kits.map((k) => k.id));
    return Response.json({ ok: true });
  } catch (e) {
    return serverError(e, "We couldn’t update your alerts.");
  }
}
