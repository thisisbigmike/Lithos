"use client";

import { useSelectedWalletAccount } from "@solana/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IS_DEVNET, RECORD_CHAIN, txExplorerUrl } from "@/lib/chain";
import { formatDateTime, shortAddress } from "@/lib/format";
import { CONTEXT_MAX, DESCRIPTION_MAX, linkUrl, type Kit, type LinkErrors, type OfficialLinks } from "@/lib/kits/model";
import { LEVEL_ORDER } from "@/lib/levels";
import { AddressChip } from "../address-chip";
import { ExplorerLink } from "../explorer-link";
import { Icon } from "../icon";
import { LevelChip } from "../level";
import { VerdictBadge, VERDICT_META } from "../verdict";
import { useToast } from "../toast";
import { ConnectDialog } from "../wallet/connect-dialog";
import { PayDialog, type PaymentIntent } from "../wallet/pay-dialog";
import { RecordDialog } from "../wallet/record-dialog";
import { useSession } from "../wallet/wallet-providers";
import { Field } from "./field";
import { WatchdogPanel } from "./watchdog-panel";

async function patchKit(id: string, body: object): Promise<{ kit?: Kit; error?: string; errors?: LinkErrors }> {
  const res = await fetch(`/api/kits/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await res.json()) as { kit?: Kit; error?: string; errors?: LinkErrors };
}

function StepHeader({ title, text }: { title: string; text: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1] text-balance">{title}</h1>
      <p className="body m-0 max-w-[60ch] text-muted">{text}</p>
    </div>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-ev-against-soft px-4 py-3 text-ink">
      <Icon name="triangle-alert" className="mt-0.5 shrink-0 text-ev-against" />
      <p className="body m-0">{message}</p>
    </div>
  );
}

// 1. Connect: sign in with the wallet that will lead the takeover.
export function StepConnect({ onContinue }: { onContinue: () => void }) {
  const { lead, setLead, signOut } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
      <StepHeader
        title="Connect the wallet that will lead this takeover"
        text="This wallet signs your kit. Holders and reviewers will see it as the takeover lead. You can use a shared multisig wallet for extra trust."
      />
      {lead ? (
        <>
          <p className="label m-0 flex flex-wrap items-center gap-2">
            <span className="su-chip-dot text-ev-strong" aria-hidden="true" />
            Connected as <AddressChip address={lead} name="lead wallet" />
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="su-btn su-btn-primary su-btn-lg" onClick={onContinue}>
              Continue
            </button>
            <button type="button" className="su-btn su-btn-ghost su-btn-lg" onClick={() => void signOut()}>
              Use a different wallet
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={() => setOpen(true)}>
          <Icon name="wallet" size={18} />
          Connect wallet
        </button>
      )}
      <p className="ck-help">We never ask for your seed phrase. No field in Lithos accepts one.</p>
      {open && (
        <ConnectDialog
          onClose={() => setOpen(false)}
          onSignedIn={(address) => {
            setOpen(false);
            setLead(address);
            onContinue();
          }}
        />
      )}
    </section>
  );
}

// 2. Links: the community's new official links and a short description.
export function StepLinks({ kit, onSaved }: { kit: Kit; onSaved: (kit: Kit) => void }) {
  const initial = (k: keyof OfficialLinks) => {
    const v = kit.links[k];
    return v ? (k === "x" ? `@${v}` : k === "telegram" ? `t.me/${v}` : v) : "";
  };
  const [values, setValues] = useState({
    website: initial("website"),
    x: initial("x"),
    telegram: initial("telegram"),
    discord: initial("discord"),
    logo: initial("logo"),
    description: kit.description,
  });
  const [errors, setErrors] = useState<LinkErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues({ ...values, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { description, ...links } = values;
    try {
      const body = await patchKit(kit.id, { links, description });
      if (body.kit) return onSaved(body.kit);
      setErrors(body.errors ?? {});
      setError(body.errors ? null : (body.error ?? "We couldn’t save your links."));
    } catch {
      setError("We couldn’t save your links. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="su-card gap-5 p-[clamp(20px,4vw,32px)]" noValidate>
      <StepHeader title="Add your community’s official links" text="These become the only links your official-links page shows, and they go into every listing request." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="X account" placeholder="@yourtoken" value={values.x} onChange={set("x")} error={errors.x} autoComplete="off" />
        <Field label="Telegram group" placeholder="t.me/yourtoken" value={values.telegram} onChange={set("telegram")} error={errors.telegram} autoComplete="off" />
        <Field label="Website" optional placeholder="https://yourtoken.xyz" value={values.website} onChange={set("website")} error={errors.website} inputMode="url" />
        <Field label="Discord" optional placeholder="https://discord.gg/yourtoken" value={values.discord} onChange={set("discord")} error={errors.discord} inputMode="url" />
      </div>
      <Field
        label="New logo link"
        optional
        placeholder="https://…/logo.png"
        hint="A square PNG or SVG, at least 400 px. Paste a link to where it’s hosted."
        value={values.logo}
        onChange={set("logo")}
        error={errors.logo}
        inputMode="url"
      />
      <Field
        label="Short description"
        multiline
        maxLength={DESCRIPTION_MAX}
        placeholder="Describe the project under its new community leadership, in two or three sentences."
        value={values.description}
        onChange={set("description")}
        error={errors.description}
        hint={`${values.description.trim().length}/${DESCRIPTION_MAX} characters`}
      />
      <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-ev-supports-soft px-4 py-3">
        <Icon name="info" className="mt-0.5 shrink-0 text-ev-supports" />
        <p className="body m-0">Post a message from your new X account that links to your kit page. Listing sites check for it.</p>
      </div>
      <ErrorLine message={error} />
      <button type="submit" className="su-btn su-btn-primary su-btn-lg self-start" disabled={saving}>
        {saving ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}

// 3. Evidence: review the frozen report and add context for reviewers.
export function StepEvidence({ kit, onSaved, onKit }: { kit: Kit; onSaved: (kit: Kit) => void; onKit: (kit: Kit) => void }) {
  const [context, setContext] = useState(kit.context);
  const [busy, setBusy] = useState<"save" | "refresh" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { report } = kit;
  const signals = [...report.signals].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));

  async function run(kind: "save" | "refresh") {
    setBusy(kind);
    setError(null);
    try {
      const body = await patchKit(kit.id, kind === "save" ? { context } : { refreshReport: true });
      if (!body.kit) return setError(body.error ?? "Something went wrong.");
      if (kind === "save") onSaved(body.kit);
      else onKit(body.kit);
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
      <StepHeader title="Check your evidence before you share it" text="This is what holders and reviewers will see. You can’t edit the evidence, but you can add context." />
      <div className="flex flex-col gap-3">
        <VerdictBadge verdict={report.verdict} />
        <p className="body m-0 text-muted">{VERDICT_META[report.verdict].text}</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {signals.map((s, i) => (
            <li key={s.title} className={`flex flex-col gap-1 py-3 ${i > 0 ? "border-t border-line" : ""}`}>
              <span className="self-start">
                <LevelChip level={s.level} />
              </span>
              <span className="title">{s.title}</span>
              <span className="body text-muted">{s.detail}</span>
            </li>
          ))}
        </ul>
        <p className="ck-help flex flex-wrap items-center gap-x-4 gap-y-1">
          Evidence from {formatDateTime(report.generatedAt)}
          <button type="button" className="su-link cursor-pointer border-0 bg-transparent p-0" style={{ font: "inherit" }} onClick={() => run("refresh")} disabled={busy !== null}>
            {busy === "refresh" ? "Refreshing…" : "Refresh evidence"}
          </button>
          <Link href={`/report/${kit.mint}`} className="su-link" target="_blank">
            Open full report
          </Link>
        </p>
      </div>
      <Field
        label="Context for reviewers"
        optional
        multiline
        maxLength={CONTEXT_MAX}
        placeholder="For example, the date the developer’s channels went silent, or a link to the announcement that started the takeover."
        value={context}
        onChange={(e) => setContext(e.target.value)}
        hint={`${context.trim().length}/${CONTEXT_MAX} characters`}
      />
      <ErrorLine message={error} />
      <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={() => run("save")} disabled={busy !== null}>
        {busy === "save" ? "Saving…" : "Looks right, continue"}
      </button>
    </section>
  );
}

// 4. Support: the link holders use to sign. It opens once the kit is recorded,
// because recording locks the links every signature refers to.
export function StepSupport({ kit, onContinue }: { kit: Kit; onContinue: () => void }) {
  const toast = useToast();
  const symbol = kit.report.token?.symbol ?? "the token";
  const recorded = kit.status === "recorded";
  const supportPath = `/t/${kit.mint}/support?kit=${kit.id}`;
  const supportUrl = typeof window === "undefined" ? supportPath : new URL(supportPath, window.location.origin).toString();
  const post = `Official update: our takeover kit for $${symbol} is ${recorded ? "live" : "almost ready"}. It shows the developer’s exit on-chain and lists our only official links. Hold $${symbol}? Add your support with a free signature (no transaction, no fee): ${supportUrl}`;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${what} copied` });
    } catch {
      toast({ title: "Couldn’t copy", message: "Select the text and copy it instead." });
    }
  }

  return (
    <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
      <StepHeader
        title="Ask holders to back your links"
        text={`Holders of ${symbol} sign a free message to support your links. We count their support by how many tokens they held in the snapshot.`}
      />
      {!recorded && (
        <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-ev-supports-soft px-4 py-3">
          <Icon name="info" className="mt-0.5 shrink-0 text-ev-supports" />
          <p className="body m-0">The support link opens once you record your kit in the next step. Recording locks your links, so every signature backs the final version.</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <p className="caption m-0 text-muted">Support link</p>
        <div className="flex items-start gap-2">
          <code className="ck-message flex-1 px-3 py-2">{supportUrl}</code>
          <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-md" aria-label="Copy support link" onClick={() => copy(supportUrl, "Support link")}>
            <Icon name="copy" />
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="caption m-0 text-muted">Ready-to-post message</p>
        <pre className="ck-message">{post}</pre>
        <button type="button" className="su-btn su-btn-secondary su-btn-md self-start" onClick={() => copy(post, "Message")}>
          <Icon name="copy" size={18} />
          Copy message
        </button>
      </div>
      <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={onContinue}>
        Continue
      </button>
    </section>
  );
}

// 5. Record: anchor the kit's fingerprint on Solana with one memo transaction.
export function StepRecord({ kit, onKit, onContinue }: { kit: Kit; onKit: (kit: Kit) => void; onContinue: () => void }) {
  const { setLead } = useSession();
  const [account] = useSelectedWalletAccount();
  const [dialog, setDialog] = useState<"record" | "connect" | "pay" | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the server asks for the takeover pack payment before recording.
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const walletMatches = account?.address === kit.lead;

  async function prepare() {
    if (account && walletMatches && !account.chains.includes(RECORD_CHAIN)) {
      return setError(`Your wallet can’t send transactions on ${RECORD_CHAIN}. Switch its network, or use another wallet.`);
    }
    setPreparing(true);
    setError(null);
    try {
      const res = await fetch(`/api/kits/${kit.id}/prepare`, { method: "POST" });
      if (res.status === 402) {
        const pay = await fetch(`/api/kits/${kit.id}/payment?product=takeover`);
        if (pay.ok) setIntent((await pay.json()) as PaymentIntent);
        return setDialog(walletMatches ? "pay" : "connect");
      }
      const body = (await res.json()) as { kit?: Kit; error?: string };
      if (!body.kit) return setError(body.error ?? "We couldn’t prepare the fingerprint.");
      onKit(body.kit);
      setDialog(walletMatches ? "record" : "connect");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setPreparing(false);
    }
  }

  if (kit.status === "recorded" && kit.anchorSignature) {
    return (
      <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
        <StepHeader title="Recorded on Solana" text={`Anyone can check that your kit hasn’t changed since ${formatDateTime(kit.recordedAt ?? kit.updatedAt)}.`} />
        <RecordFacts kit={kit} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="su-btn su-btn-primary su-btn-lg" onClick={onContinue}>
            Continue
          </button>
          <Link href={`/t/${kit.mint}`} className="su-btn su-btn-secondary su-btn-lg" target="_blank">
            Open official-links page
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
      <StepHeader
        title="Record your kit’s fingerprint on Solana"
        text="We create a fingerprint of your evidence and links and record it in one Solana transaction. Anyone can then check that your kit hasn’t changed since today."
      />
      {IS_DEVNET && <p className="label m-0 text-muted">Test mode: recording on Solana devnet.</p>}
      <p className="ck-help">Network fee: less than one cent, paid in SOL from your wallet.</p>
      {!walletMatches && (
        <p className="body m-0 text-muted">
          You’ll be asked to connect the lead wallet <span className="label">{shortAddress(kit.lead)}</span> in this browser first.
        </p>
      )}
      <ErrorLine message={error} />
      {intent && !intent.paid && (
        <p className="body m-0">
          Recording, the submission pack and the PDF are part of the takeover pack: <span className="font-semibold">${intent.usdc} in USDC</span>, once for this token.
        </p>
      )}
      <button type="button" className="su-btn su-btn-primary su-btn-lg self-start" onClick={prepare} disabled={preparing}>
        <Icon name="shield-check" size={18} />
        {preparing ? "Preparing…" : intent && !intent.paid ? `Pay $${intent.usdc} and record` : "Record on Solana"}
      </button>
      {dialog === "connect" && (
        <ConnectDialog
          onClose={() => setDialog(null)}
          onSignedIn={(address) => {
            setLead(address);
            setDialog(address === kit.lead ? (intent && !intent.paid ? "pay" : "record") : null);
            if (address !== kit.lead) setError(`That’s a different wallet. Connect ${shortAddress(kit.lead)} to record this kit.`);
          }}
        />
      )}
      {dialog === "pay" && intent && account && account.address === kit.lead && (
        <PayDialog
          confirmUrl={`/api/kits/${kit.id}/payment`}
          intent={intent}
          account={account}
          onClose={() => setDialog(null)}
          onPaid={() => {
            setIntent({ ...intent, paid: true });
            setDialog(null);
            void prepare();
          }}
        />
      )}
      {dialog === "record" && account && account.address === kit.lead && account.chains.includes(RECORD_CHAIN) && (
        <RecordDialog
          kit={kit}
          account={account}
          onClose={() => setDialog(null)}
          onRecorded={(k) => {
            setDialog(null);
            onKit(k);
          }}
        />
      )}
    </section>
  );
}

function RecordFacts({ kit }: { kit: Kit }) {
  return (
    <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
      <dt className="caption text-muted">Transaction</dt>
      <dd className="m-0">
        <ExplorerLink href={txExplorerUrl(kit.anchorSignature!)} label={`${shortAddress(kit.anchorSignature!)} · View on Solscan`} className="label text-link underline underline-offset-[3px]" />
      </dd>
      <dt className="caption text-muted">Fingerprint</dt>
      <dd className="m-0">
        <code className="ck-message block px-3 py-2">{kit.packSha256}</code>
      </dd>
      <dt className="caption text-muted">Lead wallet</dt>
      <dd className="m-0">
        <AddressChip address={kit.lead} name="lead wallet" explorer="account" />
      </dd>
    </dl>
  );
}

// 6. Pack: the submission pack, open once the kit is recorded (recording is the
// paid step), plus Watchdog for after the takeover.
export function StepPack({ kit }: { kit: Kit }) {
  const links = (["x", "telegram", "website", "discord"] as const).filter((k) => kit.links[k]);
  return (
    <div className="flex flex-col gap-6">
      <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
        <StepHeader title="Unlock your submission pack" text="One payment covers every listing site for this token." />
        <p className="m-0 flex items-baseline gap-2">
          <span className="font-mono text-[clamp(30px,2vw+22px,40px)] leading-none font-medium">$79</span>
          <span className="label text-muted">paid in USDC on Solana</span>
        </p>
        <ul className="body m-0 flex flex-col gap-1.5 pl-5 text-muted">
          <li>Official-links page and share card</li>
          <li>Holder support collection</li>
          <li>Pre-filled requests for CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan and pump.fun</li>
          <li>PDF evidence report</li>
        </ul>
        {kit.status === "recorded" ? (
          <>
            <Link href={`/kit/${kit.id}/pack`} className="su-btn su-btn-primary su-btn-lg self-start">
              <Icon name="file-text" size={18} />
              Open your submission pack
            </Link>
            <PackPaymentNote kitId={kit.id} />
          </>
        ) : (
          <p className="body m-0 text-muted">Record your kit on Solana first. The pack links to its fingerprint.</p>
        )}
        <p className="body m-0 text-muted">
          For pump.fun tokens, paying with a share of creator fees instead is <span className="font-semibold">coming soon</span>.
        </p>
        <p className="ck-help">Payment covers preparing your evidence. Listing sites make their own decisions, and we can’t guarantee approval.</p>
      </section>
      <section className="su-card gap-4">
        <h2 className="heading-2 m-0">Your kit</h2>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {links.map((k) => (
            <li key={k} className="max-w-full min-w-0">
              <a href={linkUrl(k, kit.links[k]!)} target="_blank" rel="noopener noreferrer" className="su-chip su-chip-neutral max-w-full no-underline">
                <Icon name="link" size={16} />
                {/* Long website links shorten with an ellipsis instead of widening the page. */}
                <span className="min-w-0 truncate">
                  {k === "x" ? `@${kit.links.x}` : k === "telegram" ? `t.me/${kit.links.telegram}` : kit.links[k]!.replace(/^https:\/\//, "")}
                </span>
              </a>
            </li>
          ))}
        </ul>
        {kit.anchorSignature && <RecordFacts kit={kit} />}
        {kit.status === "recorded" && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/t/${kit.mint}`} className="su-btn su-btn-secondary su-btn-md" target="_blank">
              Official-links page
            </Link>
            <Link href={`/t/${kit.mint}/support?kit=${kit.id}`} className="su-btn su-btn-ghost su-btn-md" target="_blank">
              Holder support page
            </Link>
          </div>
        )}
      </section>
      <WatchdogPanel kit={kit} />
    </div>
  );
}

// Under the pack link: whether this kit paid, or that payments are off for now.
function PackPaymentNote({ kitId }: { kitId: string }) {
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/kits/${kitId}/payment?product=takeover`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => live && setIntent(b as PaymentIntent | null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [kitId]);
  if (!intent) return null;
  return (
    <p className="body m-0 text-muted">
      {intent.enabled ? "Paid. The pack is yours for this token." : "Free during launch: payments switch on later, and kits recorded now stay unlocked."}
    </p>
  );
}
