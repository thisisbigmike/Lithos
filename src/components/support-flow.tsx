"use client";

import { getBase64Decoder } from "@solana/kit";
import { useSelectedWalletAccount, useSignMessage } from "@solana/react";
import type { UiWalletAccount } from "@wallet-standard/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatDate, formatDateTime, shortAddress } from "@/lib/format";
import type { Kit, SupportTotals } from "@/lib/kits/model";
import { AddressChip } from "./address-chip";
import { Dialog, WaitingForWallet } from "./dialog";
import { Icon } from "./icon";
import { ShareButtons } from "./share-buttons";
import { SupportMeter } from "./support-meter";
import { ConnectDialog, isUserRejection } from "./wallet/connect-dialog";

type HolderCheck = {
  open: boolean;
  totals: SupportTotals;
  holder: { inSnapshot: boolean; amount: string; pct: number | null };
  signedAt: string | null;
  message: string;
  snapshotTakenAt: string | null;
};

type View =
  | { kind: "idle" }
  | { kind: "checking"; wallet: string }
  | { kind: "ready"; check: HolderCheck; wallet: string }
  | { kind: "not-holder"; check: HolderCheck; wallet: string }
  | { kind: "already"; signedAt: string; wallet: string }
  | { kind: "signed"; wallet: string }
  | { kind: "error"; message: string };

const POLL_MS = 20_000;

export function SupportFlow({ kit, initialTotals, open }: { kit: Kit; initialTotals: SupportTotals; open: boolean }) {
  const token = kit.report.token;
  const name = token?.name ?? "this token";
  const symbol = token?.symbol ?? name;
  const [account] = useSelectedWalletAccount();
  const [totals, setTotals] = useState(initialTotals);
  const [view, setView] = useState<View>({ kind: "idle" });
  const [dialog, setDialog] = useState<"connect" | "sign" | null>(null);

  // Keep the meter live while the page is open.
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/kits/${kit.id}/support`);
        if (res.ok) setTotals(((await res.json()) as { totals: SupportTotals }).totals);
      } catch {
        // Ignore a missed refresh; the next one will try again.
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [kit.id]);

  const check = useCallback(
    async (wallet: string) => {
      setView({ kind: "checking", wallet });
      try {
        const res = await fetch(`/api/kits/${kit.id}/support?wallet=${wallet}`);
        const body = (await res.json()) as HolderCheck & { error?: string };
        if (!res.ok) return setView({ kind: "error", message: body.error ?? "We couldn’t check your wallet." });
        setTotals(body.totals);
        if (body.signedAt) return setView({ kind: "already", signedAt: body.signedAt, wallet });
        setView({ kind: body.holder.inSnapshot ? "ready" : "not-holder", check: body, wallet });
      } catch {
        setView({ kind: "error", message: "Check your connection and try again." });
      }
    },
    [kit.id],
  );

  const shareText = `I back the official links for $${symbol}. Holders: add your support with a free signature, no transaction.`;

  return (
    <div className="mx-auto box-border flex max-w-[720px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-8">
      <header className="flex flex-col gap-2">
        <p className="caption m-0 text-muted">Holder support</p>
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1] text-balance">Support the {name} community takeover</h1>
        <p className="body m-0 text-muted">
          Sign a free message to show you back the community’s official links. Your support counts by how many tokens you held in the snapshot
          {kit.report.snapshot ? ` on ${formatDate(kit.report.snapshot.takenAt)}` : ""}.
        </p>
        <div className="label flex flex-wrap items-center gap-2 text-muted">
          <span>Takeover led by</span>
          <AddressChip address={kit.lead} name="lead wallet" explorer="account" />
          <Link href={`/t/${kit.mint}`} className="su-link">
            See the official links
          </Link>
        </div>
      </header>

      <ul className="ck-safety">
        {["It’s a message, not a transaction.", "It’s free. There’s no network fee.", "It can’t move your tokens or SOL.", "We never ask for your seed phrase."].map((t) => (
          <li key={t}>
            <Icon name="check" size={18} />
            {t}
          </li>
        ))}
      </ul>

      <section className="su-card gap-5">
        <SupportMeter totals={totals} symbol={symbol} />

        {!open ? (
          <p className="body m-0 text-muted">Holder support can’t be counted for this takeover because it has no holder snapshot.</p>
        ) : view.kind === "idle" || view.kind === "error" ? (
          <>
            {view.kind === "error" && (
              <p role="alert" className="body m-0 flex items-start gap-2">
                <Icon name="triangle-alert" className="mt-0.5 shrink-0 text-ev-against" />
                {view.message}
              </p>
            )}
            <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={() => setDialog("connect")}>
              <Icon name="wallet" size={18} />
              Connect wallet
            </button>
          </>
        ) : view.kind === "checking" ? (
          <WaitingForWallet text={`Checking ${shortAddress(view.wallet)} in the snapshot…`} />
        ) : view.kind === "not-holder" ? (
          <>
            <p className="body m-0">
              Your wallet <span className="label">{shortAddress(view.wallet)}</span> didn’t hold {symbol} at that moment, so your signature can’t be counted.
            </p>
            <button type="button" className="su-btn su-btn-secondary su-btn-md self-start" onClick={() => setDialog("connect")}>
              Use a different wallet
            </button>
          </>
        ) : view.kind === "already" ? (
          <p className="body m-0 flex items-start gap-2">
            <Icon name="circle-check" className="mt-0.5 shrink-0 text-ev-strong" />
            You’ve already supported this takeover on {formatDateTime(view.signedAt)}.
          </p>
        ) : view.kind === "signed" ? (
          <>
            <p className="title m-0 flex items-start gap-2">
              <Icon name="circle-check" className="mt-0.5 shrink-0 text-ev-strong" />
              Thanks, your support is counted.
            </p>
            <ShareButtons path={`/t/${kit.mint}/support?kit=${kit.id}`} text={shareText} />
          </>
        ) : (
          <>
            <p className="body m-0">
              Your wallet held <span className="label">{Number(view.check.holder.amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}</span> {symbol}
              {view.check.holder.pct !== null && ` (${view.check.holder.pct}% of supply)`} in the snapshot.
            </p>
            <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={() => setDialog("sign")}>
              <Icon name="pen-line" size={18} />
              Sign support message
            </button>
          </>
        )}
      </section>

      {dialog === "connect" && (
        <ConnectDialog
          purpose="holder"
          onClose={() => setDialog(null)}
          onConnected={(a) => {
            setDialog(null);
            void check(a.address);
          }}
        />
      )}
      {dialog === "sign" && view.kind === "ready" && account?.address === view.wallet && (
        <SupportSignDialog
          kit={kit}
          account={account}
          message={view.check.message}
          onClose={() => setDialog(null)}
          onExpired={() => {
            setDialog(null);
            void check(view.wallet);
          }}
          onSigned={(next) => {
            setDialog(null);
            setTotals(next);
            setView({ kind: "signed", wallet: view.wallet });
          }}
        />
      )}
    </div>
  );
}

function SupportSignDialog({
  kit,
  account,
  message,
  onClose,
  onSigned,
  onExpired,
}: {
  kit: Kit;
  account: UiWalletAccount;
  message: string;
  onClose: () => void;
  onSigned: (totals: SupportTotals) => void;
  onExpired: () => void;
}) {
  const signMessage = useSignMessage(account);
  const [phase, setPhase] = useState<"explain" | "wallet" | "rejected" | "error">("explain");
  const [error, setError] = useState("");

  async function sign() {
    setPhase("wallet");
    try {
      const { signature } = await signMessage({ message: new TextEncoder().encode(message) });
      const res = await fetch(`/api/kits/${kit.id}/support`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: account.address, message, signature: getBase64Decoder().decode(signature) }),
      });
      const body = (await res.json()) as { totals?: SupportTotals; error?: string };
      if (res.ok && body.totals) return onSigned(body.totals);
      if (body.error?.includes("expired")) return onExpired();
      setError(body.error ?? "We couldn’t record your support.");
      setPhase("error");
    } catch (e) {
      if (isUserRejection(e)) return setPhase("rejected");
      setError(e instanceof Error ? e.message : "Something went wrong with the wallet.");
      setPhase("error");
    }
  }

  return (
    <Dialog eyebrow={phase === "explain" ? "Before the wallet opens" : phase === "wallet" ? "Waiting for your wallet" : undefined} title="Sign support message" onClose={onClose}>
      {phase === "explain" && (
        <>
          <p className="su-dialog-body m-0">Your wallet will show you this exact text. Signing it is free and cannot move your funds.</p>
          <pre className="ck-message">{message}</pre>
          <div className="su-dialog-actions">
            <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={sign}>
              Open wallet to sign
            </button>
          </div>
        </>
      )}
      {phase === "wallet" && <WaitingForWallet />}
      {(phase === "rejected" || phase === "error") && (
        <>
          <p className="su-dialog-body m-0">{phase === "rejected" ? "Signature cancelled. Nothing was signed or sent." : error}</p>
          <div className="su-dialog-actions">
            <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={onClose}>
              Close
            </button>
            <button type="button" className="su-btn su-btn-primary su-btn-md" onClick={sign}>
              Try again
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
