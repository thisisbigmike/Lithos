"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDate, plural } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/kits/platforms";
import type { KitStage, KitSummary } from "@/lib/kits/progress";
import { AddressChip } from "../address-chip";
import { EmptyState } from "../empty-state";
import { Icon, type IconName } from "../icon";
import { SupportMeter } from "../support-meter";
import { useToast } from "../toast";
import { VerdictBadge } from "../verdict";
import { ConnectDialog } from "../wallet/connect-dialog";
import { useSession } from "../wallet/wallet-providers";
import { STATUS_CHIP } from "./pack-view";
import { StartKit } from "./start-kit";

const STAGE: Record<KitStage, { label: string; icon: IconName; chip: string }> = {
  draft: { label: "Draft", icon: "pen-line", chip: "ck-level ck-level-check" },
  recorded: { label: "Recorded on Solana", icon: "shield-check", chip: "ck-level ck-level-supports" },
  submitted: { label: "Submitted", icon: "clock", chip: "ck-level ck-level-supports" },
  approved: { label: "Approved", icon: "circle-check", chip: "ck-level ck-level-strong" },
};

// Results are tagged with the wallet they belong to, so switching wallets never shows the old list.
type Loaded = { lead: string; kits: KitSummary[] } | { lead: string; error: string };

// `embedded` renders it as a dashboard tab: a section heading, no wallet line.
export function MyKits({ embedded = false, startOpen = false }: { embedded?: boolean; startOpen?: boolean } = {}) {
  const { lead, loading, setLead, signOut } = useSession();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [connecting, setConnecting] = useState(false);
  // In the dashboard, kits start right here instead of on another page.
  const [starting, setStarting] = useState(startOpen);
  const refresh = () => {
    setStarting(false);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (!lead) return;
    let live = true;
    (async () => {
      const res = await fetch("/api/kits", { cache: "no-store" });
      const body = ((await res.json().catch(() => null)) ?? {}) as { kits?: KitSummary[]; error?: string };
      if (!live) return;
      // The session ran out since the page loaded: show the connect step again.
      if (res.status === 401) {
        setLead(null);
        return;
      }
      if (!res.ok || !body.kits) throw new Error(body.error ?? "We couldn’t load your kits.");
      setLoaded({ lead, kits: body.kits });
    })().catch((e: unknown) => {
      if (live) setLoaded({ lead, error: e instanceof Error ? e.message : "We couldn’t load your kits." });
    });
    return () => {
      live = false;
    };
  }, [lead, setLead, attempt]);

  const current = lead && loaded?.lead === lead ? loaded : null;
  const kits = current && "kits" in current ? current.kits : null;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {embedded ? <h2 className="heading-2 m-0">Takeover kits</h2> : <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1]">My takeover kits</h1>}
          {lead && !embedded && (
            <div className="label flex flex-wrap items-center gap-2 text-muted">
              Connected as <AddressChip address={lead} name="lead wallet" explorer="account" />
              <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={() => void signOut()}>
                Use a different wallet
              </button>
            </div>
          )}
        </div>
        {kits &&
          kits.length > 0 &&
          (embedded ? (
            <button type="button" className="su-btn su-btn-primary su-btn-md" aria-expanded={starting} onClick={() => setStarting(!starting)}>
              <Icon name={starting ? "x" : "plus"} size={18} />
              {starting ? "Close" : "New kit"}
            </button>
          ) : (
            <Link href="/kit/new" className="su-btn su-btn-primary su-btn-md">
              <Icon name="plus" size={18} />
              New kit
            </Link>
          ))}
      </header>

      {loading ? (
        <Waiting text="Checking your wallet…" />
      ) : !lead ? (
        <EmptyState
          icon="wallet"
          title="Connect your wallet to see your kits"
          text={
            <p className="m-0">
              Each kit belongs to the wallet that started it. Your wallet signs a message to confirm it’s yours. Signing is free and can’t move your funds.
            </p>
          }
          action={
            <div className="flex flex-col items-start gap-3">
              <button type="button" className="su-btn su-btn-primary su-btn-lg" onClick={() => setConnecting(true)}>
                <Icon name="wallet" size={18} />
                Connect wallet
              </button>
              <p className="ck-help m-0">We never ask for your seed phrase. No field in Lithos accepts one.</p>
              <p className="body m-0 text-muted">
                No kit yet?{" "}
                <Link href="/" className="su-link">
                  Start with a free evidence report
                </Link>
                .
              </p>
            </div>
          }
        />
      ) : !current ? (
        <Waiting text="Loading your kits…" />
      ) : "error" in current ? (
        <EmptyState
          icon="circle-x"
          title="We couldn’t load your kits"
          text={current.error}
          action={
            <button
              type="button"
              className="su-btn su-btn-secondary su-btn-md"
              onClick={() => {
                setLoaded(null);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          }
        />
      ) : current.kits.length === 0 ? (
        embedded ? (
          <>
            <p className="body m-0 text-muted">No kits yet. When a token’s developer has left, a takeover kit turns the evidence into listing requests your community can send.</p>
            <StartKit onStarted={refresh} autoFocus={startOpen} />
          </>
        ) : (
          <EmptyState
            icon="file-text"
            title="No kits yet"
            text="Start with a free evidence report. You can start a takeover kit from the report."
            action={
              <Link href="/" className="su-btn su-btn-primary su-btn-md">
                Check a token
              </Link>
            }
          />
        )
      ) : (
        <>
          {embedded && starting && <StartKit onStarted={refresh} autoFocus={startOpen} />}
          <ul className="m-0 grid list-none gap-6 p-0 lg:grid-cols-2">
            {current.kits.map((k) => (
              <li key={k.id} className="flex min-w-0">
                <KitCard kit={k} />
              </li>
            ))}
          </ul>
          <p className="ck-datanote">Data by CoinGecko API</p>
        </>
      )}

      {connecting && (
        <ConnectDialog
          onClose={() => setConnecting(false)}
          onSignedIn={(address) => {
            setConnecting(false);
            setLead(address);
          }}
        />
      )}
    </>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <p className="body m-0 flex items-center gap-3 text-muted">
      <Icon name="loader-circle" className="ck-spin" />
      {text}
    </p>
  );
}

function nextStep(kit: KitSummary): string {
  if (kit.status !== "recorded") {
    return kit.resumeStep === 2 ? "Next: add your community’s official links." : "Next: check your evidence, then record the kit on Solana.";
  }
  const { approved, submitted, rejected, sites } = kit.pack;
  if (approved === sites.length) return "Approved by every listing site.";
  if (approved > 0) return `Approved by ${plural(approved, "site")}. Track the others in your pack.`;
  if (submitted > 0) return "Waiting for replies. Mark each one in your pack.";
  if (rejected > 0) return "Your pack shows what to strengthen before you try again.";
  return "Next: collect holder support, then send your request to each listing site.";
}

function KitCard({ kit }: { kit: KitSummary }) {
  const toast = useToast();
  const stage = STAGE[kit.stage];
  const recorded = kit.status === "recorded";
  const sent = kit.pack.sites.filter((s) => s.status !== "not-submitted");

  async function copySupportLink() {
    const url = new URL(`/t/${kit.mint}/support?kit=${kit.id}`, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Support link copied", message: "Share it so holders can add their support." });
    } catch {
      toast({ title: "Couldn’t copy", message: "Open the official-links page and copy the support link there." });
    }
  }

  return (
    <article className="su-card w-full min-w-0 gap-5 p-[clamp(20px,4vw,32px)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="title m-0 break-words">
            {kit.name ?? "Unnamed token"}
            {kit.symbol ? ` (${kit.symbol})` : ""}
          </h2>
          <AddressChip address={kit.mint} name="token address" explorer="token" />
        </div>
        <span className={`${stage.chip} max-w-full whitespace-normal`}>
          <Icon name={stage.icon} size={16} />
          {stage.label}
        </span>
      </div>

      <VerdictBadge verdict={kit.verdict} />

      <p className="body m-0 flex items-start gap-2">
        <Icon name="arrow-right" size={16} className="mt-1 shrink-0" />
        {nextStep(kit)}
      </p>

      <div className="flex flex-col gap-3 rounded-[var(--radius-md)] bg-surface p-4">
        {kit.support ? (
          <SupportMeter totals={kit.support} symbol={kit.symbol ?? "the token"} />
        ) : (
          <p className="ck-help m-0">
            {recorded ? "Support can’t be counted for this kit because it has no holder snapshot." : "Holder support opens once the kit is recorded on Solana."}
          </p>
        )}
      </div>

      {recorded && (
        <div className="flex flex-col gap-2">
          <h3 className="caption m-0 text-muted">Listing requests</h3>
          <p className="label m-0">{sent.length === 0 ? "No requests sent yet" : `${sent.length} of ${kit.pack.sites.length} sites`}</p>
          {sent.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {sent.map((s) => (
                <li key={s.id} className="max-w-full">
                  <span className={`${STATUS_CHIP[s.status]} max-w-full whitespace-normal`}>
                    {s.name}: {STATUS_LABEL[s.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
        <p className="caption m-0 text-muted">
          {recorded && kit.recordedAt ? `Recorded ${formatDate(kit.recordedAt)} · ` : ""}Updated {formatDate(kit.updatedAt)}
        </p>
        <div className="flex flex-wrap gap-2">
          {recorded ? (
            <>
              <Link href={`/kit/${kit.id}/pack`} className="su-btn su-btn-primary su-btn-md">
                Open submission pack
              </Link>
              <Link href={`/t/${kit.mint}`} className="su-btn su-btn-secondary su-btn-md">
                Official-links page
              </Link>
              {kit.support && (
                <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={() => void copySupportLink()}>
                  <Icon name="copy" size={16} />
                  Copy support link
                </button>
              )}
            </>
          ) : (
            <>
              <Link href={`/kit/new?token=${kit.mint}&step=${kit.resumeStep}`} className="su-btn su-btn-primary su-btn-md">
                Continue kit
              </Link>
              <Link href={`/report/${kit.mint}`} className="su-btn su-btn-secondary su-btn-md">
                Evidence report
              </Link>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
