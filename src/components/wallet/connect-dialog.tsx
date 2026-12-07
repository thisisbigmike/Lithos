"use client";

import { getBase64Decoder } from "@solana/kit";
import { useSelectedWalletAccount, useSignMessage } from "@solana/react";
import { useConnect, type UiWallet, type UiWalletAccount } from "@wallet-standard/react";
import { useEffect, useRef, useState } from "react";
import { shortAddress } from "@/lib/format";
import { buildSignInMessage, SIGN_IN_PREVIEW } from "@/lib/sign-in";
import { Dialog, WaitingForWallet } from "../dialog";
import { Icon } from "../icon";

export function isUserRejection(e: unknown): boolean {
  const code = (e as { code?: number } | null)?.code;
  const message = e instanceof Error ? e.message : String(e);
  return code === 4001 || /reject|denied|declined|cancel/i.test(message);
}

type Phase = "explain" | "choose" | "connecting" | "sign" | "rejected" | "error";

type ConnectDialogProps =
  // Sign-in (account or takeover lead): connect, then sign a free message so the
  // server knows they control the wallet. `quick` opens on the wallet list and asks
  // for the signature straight after connecting, with the explanation shown inline.
  | { purpose?: "lead"; quick?: boolean; onClose: () => void; onSignedIn: (address: string) => void }
  // A holder only connects: the address is enough to look up their snapshot balance.
  // `start: "choose"` skips the explain step when the page already shows what the
  // wallet will do (the buy panel explains it right above its button).
  | { purpose: "holder"; start?: "explain" | "choose"; onClose: () => void; onConnected: (account: UiWalletAccount) => void };

// Every wallet popup is explained before it opens.
export function ConnectDialog(props: ConnectDialogProps) {
  const { onClose } = props;
  const holder = props.purpose === "holder";
  const quick = props.purpose !== "holder" && props.quick === true;
  const [phase, setPhase] = useState<Phase>((props.purpose === "holder" && props.start === "choose") || quick ? "choose" : "explain");
  const [error, setError] = useState("");
  const [account, setAccount] = useState<UiWalletAccount | null>(null);
  const [, setSelected, wallets] = useSelectedWalletAccount();

  function fail(e: unknown) {
    if (isUserRejection(e)) {
      setPhase("rejected");
    } else {
      setError(e instanceof Error ? e.message : "Something went wrong with the wallet.");
      setPhase("error");
    }
  }

  function connected(a: UiWalletAccount) {
    setSelected(a);
    if (props.purpose === "holder") return props.onConnected(a);
    setAccount(a);
    setPhase("sign");
  }

  const retry = (
    <div className="su-dialog-actions">
      <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={onClose}>
        Close
      </button>
      <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={() => setPhase("choose")}>
        Try again
      </button>
    </div>
  );

  return (
    <Dialog
      eyebrow={phase === "explain" ? "Before the wallet opens" : phase === "connecting" ? "Waiting for your wallet" : undefined}
      title={phase === "choose" ? "Choose your wallet" : phase === "sign" ? "Sign in with your wallet" : "Connect your wallet"}
      onClose={onClose}
    >
      {phase === "explain" && (
        <>
          <p className="su-dialog-body m-0">
            {holder
              ? "Your wallet will ask to connect to Lithos. Connecting shares your wallet address only. It doesn’t sign or send anything."
              : "Lithos will ask your wallet to sign a message to confirm it’s yours. Signing is free and cannot move your funds. We never ask for your seed phrase."}
          </p>
          <div className="su-dialog-actions">
            <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={() => setPhase("choose")}>
              Continue to wallet
            </button>
          </div>
        </>
      )}

      {phase === "choose" && quick && (
        <p className="su-dialog-body m-0">Pick your wallet. It will connect, then ask you to sign a free message that proves it’s yours. Signing can’t move funds, and we never ask for your seed phrase.</p>
      )}
      {phase === "choose" &&
        (wallets.length === 0 ? (
          <p className="su-dialog-body m-0">
            We couldn’t find a Solana wallet in this browser. Install{" "}
            <a className="su-link" href="https://phantom.com" target="_blank" rel="noopener noreferrer">
              Phantom
            </a>
            ,{" "}
            <a className="su-link" href="https://solflare.com" target="_blank" rel="noopener noreferrer">
              Solflare
            </a>{" "}
            or{" "}
            <a className="su-link" href="https://backpack.app" target="_blank" rel="noopener noreferrer">
              Backpack
            </a>
            , then reload this page. On a phone, open this page in your wallet app’s browser.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {wallets.map((w) => (
              <WalletOption key={w.name} wallet={w} onConnecting={() => setPhase("connecting")} onConnected={connected} onError={fail} />
            ))}
          </ul>
        ))}

      {phase === "connecting" && <WaitingForWallet text="Approve the connection in your wallet. Connecting shares your wallet address only." />}

      {phase === "sign" && account && props.purpose !== "holder" && <SignInStep account={account} auto={quick} onSignedIn={props.onSignedIn} onError={fail} />}

      {phase === "rejected" && (
        <>
          <p className="su-dialog-body m-0">Request cancelled. Nothing was signed or sent.</p>
          {retry}
        </>
      )}
      {phase === "error" && (
        <>
          <p className="su-dialog-body m-0">{error}</p>
          {retry}
        </>
      )}
    </Dialog>
  );
}

function WalletOption({
  wallet,
  onConnecting,
  onConnected,
  onError,
}: {
  wallet: UiWallet;
  onConnecting: () => void;
  onConnected: (a: UiWalletAccount) => void;
  onError: (e: unknown) => void;
}) {
  const [, connect] = useConnect(wallet);

  async function choose() {
    onConnecting();
    try {
      const existing = wallet.accounts[0];
      const accounts = existing ? wallet.accounts : await connect();
      if (!accounts[0]) throw new Error("The wallet didn’t share an account.");
      onConnected(accounts[0]);
    } catch (e) {
      onError(e);
    }
  }

  return (
    <li>
      <button type="button" className="su-btn su-btn-secondary su-btn-lg su-btn-block justify-start" onClick={choose}>
        {/* Wallet icons are data URIs supplied by the wallet itself. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wallet.icon} alt="" width={24} height={24} className="rounded-[var(--radius-sm)]" />
        {wallet.name}
      </button>
    </li>
  );
}

function SignInStep({ account, auto = false, onSignedIn, onError }: { account: UiWalletAccount; auto?: boolean; onSignedIn: (address: string) => void; onError: (e: unknown) => void }) {
  const signMessage = useSignMessage(account);
  const [busy, setBusy] = useState(auto);
  const started = useRef(false);

  async function sign() {
    setBusy(true);
    try {
      // A fresh one-time nonce per attempt, fetched right before signing.
      const nonceRes = await fetch("/api/auth/nonce");
      const { nonce, error } = (await nonceRes.json().catch(() => ({}))) as { nonce?: string; error?: string };
      if (!nonceRes.ok || !nonce) throw new Error(error ?? "Sign-in is unavailable right now. Try again in a minute.");
      const message = buildSignInMessage({ address: account.address, uri: window.location.origin, nonce, issuedAt: new Date().toISOString() });
      const { signature } = await signMessage({ message: new TextEncoder().encode(message) });
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: account.address, message, signature: getBase64Decoder().decode(signature) }),
      });
      const body = (await res.json().catch(() => ({}))) as { address?: string; error?: string };
      if (!res.ok || !body.address) throw new Error(body.error ?? "We couldn’t verify the signature.");
      onSignedIn(body.address);
    } catch (e) {
      setBusy(false);
      onError(e);
    }
  }

  // Quick sign-in: the wallet's sign request follows the connection without another click.
  useEffect(() => {
    if (auto && !started.current) {
      started.current = true;
      void sign();
    }
    // sign() only reads stable props; re-running on its identity would sign twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  if (busy) return <WaitingForWallet />;
  return (
    <>
      <p className="su-dialog-body m-0">Your wallet will show a sign-in message for {shortAddress(account.address)}. Signing it is free and cannot move your funds.</p>
      <pre className="ck-message">{SIGN_IN_PREVIEW}</pre>
      <div className="su-dialog-actions">
        <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={sign}>
          <Icon name="pen-line" size={18} />
          Open wallet to sign
        </button>
      </div>
    </>
  );
}
