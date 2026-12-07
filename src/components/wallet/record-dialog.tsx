"use client";

import { getAddMemoInstruction } from "@solana-program/memo";
import {
  appendTransactionMessageInstruction,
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
import type { Kit } from "@/lib/kits/model";
import { Dialog, WaitingForWallet } from "../dialog";
import { isUserRejection } from "./connect-dialog";

type Phase = "explain" | "wallet" | "confirming" | "rejected" | "error" | "unconfirmed";

const POLL_MS = 1500;
const POLL_TRIES = 20;

// Sends one Memo-program transaction carrying the kit's fingerprint, then waits
// for the server to confirm it on-chain.
export function RecordDialog({
  kit,
  account,
  onClose,
  onRecorded,
}: {
  kit: Kit;
  account: UiWalletAccount;
  onClose: () => void;
  onRecorded: (kit: Kit) => void;
}) {
  const signer = useWalletAccountTransactionSendingSigner(account, RECORD_CHAIN);
  const [phase, setPhase] = useState<Phase>("explain");
  const [error, setError] = useState("");
  const [signature, setSignature] = useState<string | null>(null);

  async function confirm(sig: string) {
    setPhase("confirming");
    for (let i = 0; i < POLL_TRIES; i++) {
      const res = await fetch(`/api/kits/${kit.id}/record`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signature: sig }),
      });
      if (res.status === 202) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        continue;
      }
      const body = (await res.json()) as { kit?: Kit; error?: string };
      if (res.ok && body.kit) return onRecorded(body.kit);
      setError(body.error ?? "We couldn’t confirm the transaction.");
      return setPhase("error");
    }
    setPhase("unconfirmed");
  }

  async function send() {
    if (!kit.memo) return;
    setPhase("wallet");
    try {
      const res = await fetch("/api/solana/blockhash");
      if (!res.ok) throw new Error("We couldn’t reach Solana. Try again in a minute.");
      const latest = (await res.json()) as { blockhash: string; lastValidBlockHeight: string };
      const message = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(signer, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash({ blockhash: blockhash(latest.blockhash), lastValidBlockHeight: BigInt(latest.lastValidBlockHeight) }, m),
        (m) => appendTransactionMessageInstruction(getAddMemoInstruction({ memo: kit.memo! }), m),
      );
      const sig = getBase58Decoder().decode(await signAndSendTransactionMessageWithSigners(message));
      setSignature(sig);
      await confirm(sig);
    } catch (e) {
      if (isUserRejection(e)) return setPhase("rejected");
      setError(e instanceof Error ? e.message : "The transaction didn’t go through.");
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
    <Dialog eyebrow={phase === "explain" ? "Before the wallet opens" : phase === "wallet" ? "Waiting for your wallet" : undefined} title="Record on Solana" onClose={onClose}>
      {phase === "explain" && (
        <>
          <p className="su-dialog-body m-0">
            Your wallet will show a small transaction with a note (memo) containing the fingerprint. It doesn’t send tokens anywhere.
          </p>
          <pre className="ck-message">{kit.memo}</pre>
          <p className="ck-help">Network fee: less than one cent, paid in SOL from your wallet.</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={send}>
              Record on Solana
            </button>,
          )}
        </>
      )}
      {phase === "wallet" && <WaitingForWallet />}
      {phase === "confirming" && <WaitingForWallet text="Sent. Waiting for Solana to confirm the transaction…" />}
      {phase === "rejected" && (
        <>
          <p className="su-dialog-body m-0">Signature cancelled. Nothing was signed or sent.</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={send}>
              Try again
            </button>,
          )}
        </>
      )}
      {phase === "error" && (
        <>
          <p className="su-dialog-body m-0">{error}</p>
          {actions(
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={signature ? () => confirm(signature) : send}>
              Try again
            </button>,
          )}
        </>
      )}
      {phase === "unconfirmed" && signature && (
        <>
          <p className="su-dialog-body m-0">Solana hasn’t confirmed the transaction yet. This can take a minute when the network is busy.</p>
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
