import "server-only";

// Payments are off until PAYMENTS_ENABLED=true and TREASURY_ADDRESS (the wallet
// that receives USDC) are set. While off, every paid step is free.
export function paymentsEnabled(): boolean {
  return process.env.PAYMENTS_ENABLED === "true" && treasuryAddress() !== null;
}

export function treasuryAddress(): string | null {
  return process.env.TREASURY_ADDRESS?.trim() || null;
}
