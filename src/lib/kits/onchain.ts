import "server-only";
import { createSolanaRpc, isSignature, signature as toSignature } from "@solana/kit";
import { IS_DEVNET } from "../chain";
import { recordRpcUrl } from "../config";

export function recordRpc() {
  return createSolanaRpc(recordRpcUrl(IS_DEVNET));
}

export type RecordCheck = { status: "confirmed" } | { status: "pending" } | { status: "invalid"; reason: string };

// Confirms that a transaction succeeded, was paid by the lead wallet and carries
// this kit's memo. "pending" means the cluster hasn't confirmed it yet.
export async function checkMemoTransaction(sig: string, expected: { lead: string; memo: string }): Promise<RecordCheck> {
  if (!isSignature(sig)) return { status: "invalid", reason: "That isn’t a Solana transaction signature." };
  const tx = await recordRpc()
    .getTransaction(toSignature(sig), { commitment: "confirmed", encoding: "json", maxSupportedTransactionVersion: 0 })
    .send();
  if (!tx) return { status: "pending" };
  if (tx.meta?.err) return { status: "invalid", reason: "The transaction failed on Solana." };
  if (tx.transaction.message.accountKeys[0] !== expected.lead) {
    return { status: "invalid", reason: "The transaction wasn’t paid by the lead wallet." };
  }
  const logs = tx.meta?.logMessages ?? [];
  if (!logs.some((line) => line.includes(expected.memo))) {
    return { status: "invalid", reason: "The transaction doesn’t contain this kit’s fingerprint." };
  }
  return { status: "confirmed" };
}
