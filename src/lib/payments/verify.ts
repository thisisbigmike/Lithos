import "server-only";
import { isSignature, signature as toSignature } from "@solana/kit";
import { RECORD_CHAIN } from "../chain";
import { recordRpc } from "../kits/onchain";
import { paymentMemo, priceRaw, USDC_MINT, type Product } from "./products";

export type PaymentCheck =
  | { status: "confirmed"; amountRaw: bigint }
  | { status: "pending" }
  | { status: "invalid"; reason: string };

type TokenBalance = { owner?: string; mint: string; uiTokenAmount: { amount: string } };

// Confirms a payment on-chain: the transaction succeeded, the payer signed it,
// it carries the payment memo for this kit (or wallet, for a scan pass), and the
// treasury's USDC balance went up by at least the price.
export async function checkPayment(sig: string, expected: { payer: string; treasury: string; product: Product; ref: string }): Promise<PaymentCheck> {
  if (!isSignature(sig)) return { status: "invalid", reason: "That isn’t a Solana transaction signature." };
  const tx = await recordRpc()
    .getTransaction(toSignature(sig), { commitment: "confirmed", encoding: "json", maxSupportedTransactionVersion: 0 })
    .send();
  if (!tx) return { status: "pending" };
  if (tx.meta?.err) return { status: "invalid", reason: "The payment failed on Solana." };
  if (tx.transaction.message.accountKeys[0] !== expected.payer) return { status: "invalid", reason: expected.product === "scanpass" ? "The payment didn’t come from your signed-in wallet." : "The payment didn’t come from the lead wallet." };
  const memo = paymentMemo(expected.product, expected.ref);
  if (!(tx.meta?.logMessages ?? []).some((line) => line.includes(memo))) return { status: "invalid", reason: expected.product === "scanpass" ? "This transaction isn’t a scan pass payment for your wallet." : "This transaction isn’t a payment for this kit." };

  const mint = USDC_MINT[RECORD_CHAIN];
  const balance = (list: readonly TokenBalance[] | null | undefined) =>
    BigInt(list?.find((b) => b.owner === expected.treasury && b.mint === mint)?.uiTokenAmount.amount ?? "0");
  const received =
    balance(tx.meta?.postTokenBalances as readonly TokenBalance[] | undefined) - balance(tx.meta?.preTokenBalances as readonly TokenBalance[] | undefined);
  if (received < priceRaw(expected.product)) return { status: "invalid", reason: "The payment was less than the price." };
  return { status: "confirmed", amountRaw: received };
}
