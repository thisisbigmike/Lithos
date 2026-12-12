import type { NextRequest } from "next/server";
import { kitStore } from "@/lib/kits/store";
import { kitFromStartCode, sendTelegram } from "@/lib/watchdog/notify";
import { connectTelegram } from "@/lib/watchdog/store";

type Update = { message?: { chat?: { id?: number }; text?: string } };

// Telegram calls this for every message to the bot. A "/start <code>" from a
// kit's connect link ties that chat to the kit's Watchdog alerts. Telegram sends
// TELEGRAM_WEBHOOK_SECRET in a header, so nobody else can call it.
export async function POST(req: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response("Unauthorized", { status: 401 });
  const update = (await req.json().catch(() => null)) as Update | null;
  const chatId = update?.message?.chat?.id;
  const text = update?.message?.text?.trim() ?? "";
  if (!chatId) return Response.json({ ok: true });

  const code = text.startsWith("/start ") ? text.slice(7).trim() : "";
  const kitId = code ? kitFromStartCode(code) : null;
  const kit = kitId ? await kitStore().get(kitId) : null;
  if (!kit) {
    await sendTelegram(String(chatId), "Open your takeover kit on Lithos and tap “Connect Telegram” to get Watchdog alerts here.");
    return Response.json({ ok: true });
  }
  await connectTelegram(kit.id, String(chatId));
  await sendTelegram(String(chatId), `Connected. Watchdog alerts for ${kit.report.token?.symbol ?? "your token"} will arrive here.`);
  return Response.json({ ok: true });
}
