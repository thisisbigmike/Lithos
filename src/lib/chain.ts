// The Solana chain kits are recorded on, in Wallet Standard form. Set
// NEXT_PUBLIC_SOLANA_CHAIN=solana:devnet to test recording without real SOL.
export type RecordChain = "solana:mainnet" | "solana:devnet";

export const RECORD_CHAIN: RecordChain = process.env.NEXT_PUBLIC_SOLANA_CHAIN === "solana:devnet" ? "solana:devnet" : "solana:mainnet";

export const IS_DEVNET = RECORD_CHAIN === "solana:devnet";

export function txExplorerUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}${IS_DEVNET ? "?cluster=devnet" : ""}`;
}
