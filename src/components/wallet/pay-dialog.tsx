"use client";

import { getAddMemoInstruction } from "@solana-program/memo";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import {
  address,
  appendTransactionMessageInstructions,
  blockhash,
  createTransactionMessage,
  getBase58Decoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
} from "@solana/kit";
import { useWalletAccountTransactionSendingSigner } from "@solana/react";
import type { UiWalletAccount } from "@wallet-standard/react";
import { useState } from "react";
import { RECORD_CHAIN } from "@/lib/chain";
import { USDC_DECIMALS, type Product } from "@/lib/payments/products";
import { Dialog, WaitingForWallet } from "../dialog";
import { isUserRejection } from "./connect-dialog";

export type PaymentIntent = {
  enabled: boolean;
  product: Product;
  name: string;
  usdc: number;
  days: number | null;
  paid: boolean;
  activeUntil: string | null;
  treasury?: string;
  mint?: string;
  amountRaw?: string;
  memo?: string;
};

type Phase = "explain" | "wallet" | "confirming" | "rejected" | "error" | "unconfirmed";
const POLL_MS = 1500;
const POLL_TRIES = 30;

// Pays for a product in USDC: one transaction that sends the price from the
// wallet to Lithos's treasury, with a memo naming the kit (or the wallet, for a
// scan pass). The server at confirmUrl confirms it on-chain before anything unlocks.
export function PayDialog({
  confirmUrl,
  intent,
  account,
  onClose,
  onPaid,
}: {
  confirmUrl: string;
  intent: PaymentIntent;
  account: UiWalletAccount;
  onClose: () => void;
  onPaid: (activeUntil: string | null) => void;
}) {
  const signer = useWalletAccountTransactionSendingSigner(account, RECORD_CHAIN);
  const [phase, setPhase] = useState<Phase>("explain");
  const [error, setError] = useState("");
  const [signature, setSignature] = useState<string | null>(null);

  async function confirm(sig: string) {
    setPhase("confirming");
    for (let i = 0; i < POLL_TRIES; i++) {
      const res = await fetch(confirmUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product: intent.product, signature: sig }),
      });
      if (res.status === 202) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        continue;
      }
      const body = (await res.json()) as { paid?: boolean; activeUntil?: string | null; error?: string };
      if (res.ok && body.paid) return onPaid(body.activeUntil ?? null);
      setError(body.error ?? "We couldn’t confirm the payment.");
      return setPhase("error");
    }
    setPhase("unconfirmed");
  }

  async function pay() {
    if (!intent.treasury || !intent.mint || !intent.amountRaw || !intent.memo) return;
    setPhase("wallet");
    try {
      const res = await fetch("/api/solana/blockhash");
      if (!res.ok) throw new Error("We couldn’t reach Solana. Try again in a minute.");
      const latest = (await res.json()) as { blockhash: string; lastValidBlockHeight: string };
      const mint = address(intent.mint);
      const treasury = address(intent.treasury);
      const [source] = await findAssociatedTokenPda({ owner: signer.address, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });
      const [destination] = await findAssociatedTokenPda({ owner: treasury, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });
      const message = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(signer, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash({ blockhash: blockhash(latest.blockhash), lastValidBlockHeight: BigInt(latest.lastValidBlockHeight) }, m),
        (m) =>
          appendTransactionMessageInstructions(
            [
              // Opens the treasury's USDC account if it doesn't exist yet; does nothing if it does.
              getCreateAssociatedTokenIdempotentInstruction({ payer: signer, ata: destination, owner: treasury, mint }),
              getTransferCheckedInstruction({ source, mint, destination, authority: signer, amount: BigInt(intent.amountRaw!), decimals: USDC_DECIMALS }),
              getAddMemoInstruction({ memo: intent.memo! }),
            ],
            m,
          ),
      );
      const sig = getBase58Decoder().decode(await signAndSendTransactionMessageWithSigners(message));
      setSignature(sig);
      await confirm(sig);
    } catch (e) {
      if (isUserRejection(e)) return setPhase("rejected");
      const message = e instanceof Error ? e.message : "";
      setError(/insufficient|0x1\b/i.test(message) ? `Your wallet needs ${intent.usdc} USDC plus a little SOL for the network fee.` : message || "The payment didn’t go through.");
      setPhase("error");
    }
  }

  const actions = (primary: React.ReactNode) => (
    <div className="su-dialog-actions">
      <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={onClose}>
        {phase === "explain" ? "Cancel" : "Close"}
      </button>
      {primary}
    </div>
  );

  return (
    <Dialog eyebrow={phase === "wallet" ? "Waiting for your wallet" : "Pay in USDC"} title={`${intent.name} · $${intent.usdc}`} onClose={onClose}>
      {phase === "explain" && (
        <>
          <p className="su-dialog-body m-0">
            Your wallet will ask you to send {intent.usdc} USDC to Lithos{intent.days ? ` for ${intent.days} days of ${intent.name}` : ""}. The transaction carries a note
            naming {intent.product === "scanpass" ? "your wallet" : "this kit"}, so the payment is matched to it on-chain.
          </p>
          <pre className="ck-message">{intent.memo}</pre>
          <p className="ck-help">You also pay a network fee of less than one cent in SOL.</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={pay}>
              Pay {intent.usdc} USDC
            </button>,
          )}
        </>
      )}
      {phase === "wallet" && <WaitingForWallet />}
      {phase === "confirming" && <WaitingForWallet text="Sent. Waiting for Solana to confirm the payment…" />}
      {phase === "rejected" && (
        <>
          <p className="su-dialog-body m-0">Payment cancelled. Nothing was sent.</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={pay}>
              Try again
            </button>,
          )}
        </>
      )}
      {phase === "error" && (
        <>
          <p className="su-dialog-body m-0">{error}</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={signature ? () => confirm(signature) : pay}>
              Try again
            </button>,
          )}
        </>
      )}
      {phase === "unconfirmed" && signature && (
        <>
          <p className="su-dialog-body m-0">Solana hasn’t confirmed the payment yet. This can take a minute when the network is busy.</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={() => confirm(signature)}>
              Check again
            </button>,
          )}
        </>
      )}
    </Dialog>
  );
}
