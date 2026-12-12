// What Lithos sells, in USDC. Shared by the server and the browser.

export type Product = "takeover" | "watchdog" | "scanpass";

export const PRODUCTS: Record<Product, { name: string; usdc: number; days: number | null }> = {
  takeover: { name: "Takeover pack", usdc: 79, days: null },
  watchdog: { name: "Watchdog", usdc: 24, days: 30 },
  scanpass: { name: "Scan pass", usdc: 9, days: 30 },
};

export const USDC_DECIMALS = 6;

// USDC's mint on each chain.
export const USDC_MINT = {
  "solana:mainnet": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "solana:devnet": "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
} as const;

// The memo names what was paid for: a kit id, or the wallet for a scan pass.
export const paymentMemo = (product: Product, ref: string) => `lithos:pay:${product}:${ref}`;

export function priceRaw(product: Product): bigint {
  return BigInt(PRODUCTS[product].usdc) * 10n ** BigInt(USDC_DECIMALS);
}
