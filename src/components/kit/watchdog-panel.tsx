"use client";

import { useSelectedWalletAccount } from "@solana/react";
import { useCallback, useEffect, useState } from "react";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Kit } from "@/lib/kits/model";
import { PRODUCTS } from "@/lib/payments/products";
import { displayLink, LINK_NAME, SITES, type Alert, type LinkKind, type ListingResult, type ListingStatus, type WatchdogState } from "@/lib/watchdog/model";
import { Icon, type IconName } from "../icon";
import { PayDialog, type PaymentIntent } from "../wallet/pay-dialog";

type View = {
  watchdog: WatchdogState;
  alerts: Alert[];
  paymentsEnabled: boolean;
  telegramLink: string | null;
  emailAvailable: boolean;
};

const STATUS: Record<ListingStatus, { label: string; tone: string; icon: IconName }> = {
  match: { label: "Shows your links", tone: "text-ev-strong", icon: "circle-check" },
  differs: { label: "Wrong link", tone: "text-ev-against", icon: "triangle-alert" },
  missing: { label: "Missing a link", tone: "text-muted", icon: "circle-help" },
  "not-listed": { label: "Not listed", tone: "text-muted", icon: "info" },
  unavailable: { label: "Couldn’t check", tone: "text-muted", icon: "info" },
};

// Watchdog for one kit: start it, see what each listing site shows, read its
// alerts, and choose where alerts are sent.
export function WatchdogPanel({ kit }: { kit: Kit }) {
  const [view, setView] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [account] = useSelectedWalletAccount();

  const load = useCallback(async () => {
    const res = await fetch(`/api/kits/${kit.id}/watchdog`);
    if (res.ok) setView((await res.json()) as View);
  }, [kit.id]);

  useEffect(() => {
    let live = true;
    fetch(`/api/kits/${kit.id}/watchdog`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => live && b && setView(b as View))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [kit.id]);

  async function call(path: string, init: RequestInit) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(path, { ...init, headers: { "content-type": "application/json" } });
      const body = (await res.json()) as Partial<View> & { error?: string; payment?: string };
      if (res.status === 402 && body.payment === "watchdog") {
        const pay = await fetch(`/api/kits/${kit.id}/payment?product=watchdog`);
        if (pay.ok) return setIntent((await pay.json()) as PaymentIntent);
      }
      if (!res.ok) return setError(body.error ?? "Something went wrong. Try again.");
      setView((v) => (v ? { ...v, ...body } : (body as View)));
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!view) return null;
  const w = view.watchdog;
  const active = !!w.activeUntil && new Date(w.activeUntil) > new Date();
  const price = PRODUCTS.watchdog;

  return (
    <section className="su-card gap-5 p-[clamp(20px,4vw,32px)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="heading-2 m-0 flex items-center gap-2">
            <Icon name="shield-check" size={22} />
            Watchdog
          </h2>
          <p className="body m-0 text-muted">
            Every day we check that CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan and pump.fun show your official links, and look for lookalike tokens.
          </p>
        </div>
        {active && (
          <span className="su-chip su-chip-neutral">
            <Icon name="circle-check" size={16} className="text-ev-strong" />
            On until {formatDate(w.activeUntil!)}
          </span>
        )}
      </div>

      {!active && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="su-btn su-btn-primary su-btn-lg"
            disabled={busy}
            onClick={() => call(`/api/kits/${kit.id}/watchdog`, { method: "POST", body: JSON.stringify({ action: "start" }) })}
          >
            <Icon name="shield-check" size={18} />
            {busy ? "Starting…" : view.paymentsEnabled ? `Start Watchdog · $${price.usdc} for ${price.days} days` : "Start Watchdog"}
          </button>
          {!view.paymentsEnabled && <span className="label text-muted">Free during launch</span>}
        </div>
      )}

      {error && <p className="body m-0 text-ev-against">{error}</p>}

      {w.results.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="caption m-0 text-muted">{w.lastCheckedAt ? `Last checked ${formatDateTime(w.lastCheckedAt)}` : "Not checked yet"}</p>
            {active && (
              <button type="button" className="su-btn su-btn-ghost su-btn-sm" disabled={busy} onClick={() => call(`/api/kits/${kit.id}/watchdog/check`, { method: "POST" })}>
                <Icon name="clock" size={16} />
                {busy ? "Checking…" : "Check now"}
              </button>
            )}
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {w.results.map((r) => (
              <SiteRow key={r.site} result={r} mint={kit.mint} />
            ))}
          </ul>
        </div>
      )}

      {view.alerts.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="caption m-0 text-muted">Alerts</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {view.alerts.slice(0, 8).map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>
        </div>
      )}

      {active && <Channels kitId={kit.id} view={view} onView={setView} />}

      {intent && account && account.address === kit.lead && (
        <PayDialog
          kitId={kit.id}
          intent={intent}
          account={account}
          onClose={() => setIntent(null)}
          onPaid={async () => {
            setIntent(null);
            await call(`/api/kits/${kit.id}/watchdog/check`, { method: "POST" });
            await load();
          }}
        />
      )}
      {intent && (!account || account.address !== kit.lead) && <p className="body m-0 text-muted">Connect the lead wallet to pay for Watchdog.</p>}
    </section>
  );
}

function SiteRow({ result, mint }: { result: ListingResult; mint: string }) {
  const site = SITES[result.site];
  const status = STATUS[result.status];
  const shown = Object.entries(result.found)
    .map(([k, v]) => displayLink(k as LinkKind, v))
    .join(" · ");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-3 first:border-t-0">
      <a href={site.url(mint)} target="_blank" rel="noopener noreferrer" className="title text-ink no-underline hover:underline">
        {site.name}
      </a>
      <span className={`label flex items-center gap-1.5 ${status.tone}`}>
        <Icon name={status.icon} size={16} />
        {status.label}
        {result.status === "differs" && `: ${result.wrong.map((k) => LINK_NAME[k]).join(", ")}`}
      </span>
      {shown && <span className="ck-help w-full [overflow-wrap:anywhere]">{shown}</span>}
    </li>
  );
}

export function AlertRow({ alert, symbol }: { alert: Alert; symbol?: string | null }) {
  const warn = alert.kind !== "listing-changed";
  return (
    <li className={`flex gap-2.5 rounded-[var(--radius-md)] border p-3 ${warn ? "border-[var(--ev-against)] bg-ev-against-soft" : "border-line"}`}>
      <Icon name={warn ? "triangle-alert" : "info"} size={18} className={`mt-0.5 shrink-0 ${warn ? "text-ev-against" : "text-muted"}`} />
      <span className="body flex flex-col gap-0.5">
        <span className="font-semibold">
          {symbol ? `${symbol}: ` : ""}
          {alert.title}
          {!alert.readAt && <span className="ml-2 inline-block size-2 rounded-full bg-[var(--accent)] align-middle" aria-label="New" />}
        </span>
        <span className="text-muted">{alert.detail}</span>
        <span className="ck-help">
          {formatDateTime(alert.createdAt)}
          {alert.url && (
            <>
              {" · "}
              <a href={alert.url} target="_blank" rel="noopener noreferrer" className="text-link underline underline-offset-[3px]">
                Open
              </a>
            </>
          )}
        </span>
      </span>
    </li>
  );
}

function Channels({ kitId, view, onView }: { kitId: string; view: View; onView: (v: View) => void }) {
  const [email, setEmail] = useState(view.watchdog.email ?? "");
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveEmail() {
    setSaved(null);
    setError(null);
    const res = await fetch(`/api/kits/${kitId}/watchdog`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    const body = (await res.json()) as View & { error?: string };
    if (!res.ok) return setError(body.error ?? "We couldn’t save that.");
    onView(body);
    setSaved(email ? "Alerts will be emailed to you." : "Email alerts are off.");
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <p className="caption m-0 text-muted">Where alerts go</p>
      <p className="body m-0 text-muted">Every alert shows here and on your dashboard.</p>
      {view.emailAvailable && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void saveEmail();
          }}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="Email for Watchdog alerts"
            className="su-input min-w-0 flex-1"
          />
          <button type="submit" className="su-btn su-btn-secondary su-btn-md">
            Save email
          </button>
        </form>
      )}
      {view.telegramLink && (
        <div className="flex flex-wrap items-center gap-2">
          {view.watchdog.telegramConnected ? (
            <span className="label flex items-center gap-1.5 text-ev-strong">
              <Icon name="circle-check" size={16} />
              Telegram connected
            </span>
          ) : (
            <a href={view.telegramLink} target="_blank" rel="noopener noreferrer" className="su-btn su-btn-secondary su-btn-md">
              <Icon name="bell" size={16} />
              Connect Telegram
            </a>
          )}
        </div>
      )}
      {saved && <p className="body m-0 text-ev-strong">{saved}</p>}
      {error && <p className="body m-0 text-ev-against">{error}</p>}
    </div>
  );
}
