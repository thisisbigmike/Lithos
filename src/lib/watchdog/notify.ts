import "server-only";
import { createHmac } from "node:crypto";
import { BRAND } from "../brand";
import type { NewAlert } from "./check";

// Sends alerts by Telegram and email. Each channel works only when its keys are
// set (TELEGRAM_BOT_TOKEN; RESEND_API_KEY with ALERTS_FROM_EMAIL), and a failed
// send never stops the check: the alerts are already on the dashboard.

export const telegramBotUsername = () => process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || null;
const telegramToken = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || null;

export async function sendTelegram(chatId: string, text: string): Promise<void> {
  const token = telegramToken();
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  });
}

export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ALERTS_FROM_EMAIL?.trim();
  if (!key || !from) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
}

export function alertText(token: string, alerts: NewAlert[], kitUrl: string): string {
  const lines = alerts.map((a) => `• ${a.title}\n  ${a.detail}${a.url ? `\n  ${a.url}` : ""}`);
  return `${BRAND.name} Watchdog · ${token}\n\n${lines.join("\n\n")}\n\nOpen your kit: ${kitUrl}`;
}

export async function notify(channels: { email: string | null; telegramChatId: string | null }, token: string, alerts: NewAlert[], kitUrl: string) {
  if (!alerts.length) return;
  const text = alertText(token, alerts, kitUrl);
  const subject = `${BRAND.name} Watchdog: ${alerts.length === 1 ? alerts[0].title : `${alerts.length} changes for ${token}`}`;
  await Promise.allSettled([
    channels.telegramChatId ? sendTelegram(channels.telegramChatId, text) : null,
    channels.email ? sendEmail(channels.email, subject, text) : null,
  ]);
}

// The code in a "connect Telegram" link: the kit id plus a short HMAC, so only
// someone who got the link from the kit page can connect a chat to it. Telegram
// allows letters, digits, "_" and "-" up to 64 characters.
function linkSecret(): string {
  const s = process.env.SESSION_SECRET?.trim();
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}

export function telegramStartCode(kitId: string): string {
  // Hex, so the code splits cleanly at its last "_" (kit ids contain one too).
  const mac = createHmac("sha256", linkSecret()).update(`tg:${kitId}`).digest("hex").slice(0, 16);
  return `${kitId}_${mac}`;
}

export function kitFromStartCode(code: string): string | null {
  const i = code.lastIndexOf("_");
  if (i <= 0) return null;
  const kitId = code.slice(0, i);
  return telegramStartCode(kitId) === code ? kitId : null;
}
