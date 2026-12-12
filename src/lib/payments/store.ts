import "server-only";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { payments } from "@/db/schema";
import type { Product } from "./products";

export type Payment = { signature: string; kitId: string; product: Product; payer: string; amountRaw: string; chain: string; createdAt: string };

function db() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(url);
}

// Saves a confirmed payment. Returns false when the signature was already used.
export async function savePayment(p: Omit<Payment, "createdAt">): Promise<boolean> {
  const rows = await db().insert(payments).values(p).onConflictDoNothing().returning({ signature: payments.signature });
  return rows.length > 0;
}

export async function paymentsFor(kitId: string, product: Product): Promise<Payment[]> {
  const rows = await db()
    .select()
    .from(payments)
    .where(and(eq(payments.kitId, kitId), eq(payments.product, product)));
  return rows.map((r) => ({ ...r, amountRaw: String(r.amountRaw), createdAt: r.createdAt.toISOString() }));
}
