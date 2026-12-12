import "server-only";
import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { watchdogAlerts, watchdogs } from "@/db/schema";
import type { Alert, ListingResult, WatchdogState } from "./model";

type Row = typeof watchdogs.$inferSelect;
export type WatchdogRow = Row;

function db() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(url);
}

export function toState(r: Row | null, kitId: string): WatchdogState {
  return {
    kitId,
    activeUntil: r?.activeUntil?.toISOString() ?? null,
    email: r?.email ?? null,
    telegramConnected: !!r?.telegramChatId,
    results: r?.results ?? [],
    lastCheckedAt: r?.lastCheckedAt?.toISOString() ?? null,
  };
}

export async function getWatchdog(kitId: string): Promise<Row | null> {
  const [row] = await db().select().from(watchdogs).where(eq(watchdogs.kitId, kitId)).limit(1);
  return row ?? null;
}

export async function upsertWatchdog(kitId: string, patch: Partial<Omit<Row, "kitId" | "createdAt">>): Promise<Row> {
  const [row] = await db()
    .insert(watchdogs)
    .values({ kitId, ...patch })
    .onConflictDoUpdate({ target: watchdogs.kitId, set: patch })
    .returning();
  return row;
}

// Adds days to a Watchdog's run time, counting from now if it had lapsed.
export async function extendWatchdog(kitId: string, days: number): Promise<Row> {
  const current = await getWatchdog(kitId);
  const from = current?.activeUntil && current.activeUntil > new Date() ? current.activeUntil : new Date();
  return upsertWatchdog(kitId, { activeUntil: new Date(from.getTime() + days * 86_400_000) });
}

export async function activeWatchdogs(): Promise<Row[]> {
  return db().select().from(watchdogs).where(gt(watchdogs.activeUntil, new Date()));
}

export async function saveCheck(kitId: string, results: ListingResult[], seenLookalikes: string[]): Promise<void> {
  await upsertWatchdog(kitId, { results, seenLookalikes, lastCheckedAt: new Date() });
}

function toAlert(r: typeof watchdogAlerts.$inferSelect): Alert {
  return { ...r, createdAt: r.createdAt.toISOString(), readAt: r.readAt?.toISOString() ?? null };
}

export async function addAlerts(alerts: Omit<Alert, "createdAt" | "readAt">[]): Promise<void> {
  if (alerts.length) await db().insert(watchdogAlerts).values(alerts).onConflictDoNothing();
}

export async function alertsFor(kitIds: string[], limit = 50): Promise<Alert[]> {
  if (!kitIds.length) return [];
  const rows = await db()
    .select()
    .from(watchdogAlerts)
    .where(inArray(watchdogAlerts.kitId, kitIds))
    .orderBy(desc(watchdogAlerts.createdAt))
    .limit(limit);
  return rows.map(toAlert);
}

export async function markRead(kitIds: string[]): Promise<void> {
  if (!kitIds.length) return;
  await db()
    .update(watchdogAlerts)
    .set({ readAt: new Date() })
    .where(and(inArray(watchdogAlerts.kitId, kitIds), isNull(watchdogAlerts.readAt)));
}

export async function connectTelegram(kitId: string, chatId: string): Promise<void> {
  await upsertWatchdog(kitId, { telegramChatId: chatId });
}
