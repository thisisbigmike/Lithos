import "server-only";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { scanPasses } from "@/db/schema";
import { FREE_SCAN_MAX, PASS_SCAN_MAX } from "../scan";
import { paymentsEnabled } from "./config";
import { PRODUCTS } from "./products";

function db() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(url);
}

export async function passActiveUntil(wallet: string): Promise<Date | null> {
  const [row] = await db().select({ activeUntil: scanPasses.activeUntil }).from(scanPasses).where(eq(scanPasses.wallet, wallet)).orderBy(desc(scanPasses.activeUntil)).limit(1);
  return row && row.activeUntil > new Date() ? row.activeUntil : null;
}

// Saves a confirmed pass payment, adding 30 days on top of any time left.
// Returns the new end date, or the current one when the signature was already used.
export async function addPass(p: { signature: string; wallet: string; amountRaw: string; chain: string }): Promise<Date> {
  const from = (await passActiveUntil(p.wallet)) ?? new Date();
  const activeUntil = new Date(from.getTime() + PRODUCTS.scanpass.days! * 86_400_000);
  const rows = await db().insert(scanPasses).values({ ...p, activeUntil }).onConflictDoNothing().returning({ activeUntil: scanPasses.activeUntil });
  return rows[0]?.activeUntil ?? from;
}

// How many tokens this visitor can check at once.
export async function scanAllowance(wallet: string | null): Promise<{ max: number; activeUntil: Date | null }> {
  if (!wallet) return { max: FREE_SCAN_MAX, activeUntil: null };
  if (!paymentsEnabled()) return { max: PASS_SCAN_MAX, activeUntil: null };
  const activeUntil = await passActiveUntil(wallet);
  return { max: activeUntil ? PASS_SCAN_MAX : FREE_SCAN_MAX, activeUntil };
}
