"use client";

import { isAddress } from "@solana/kit";
import { useState } from "react";
import type { Account, AccountSettings, Follow } from "@/lib/account/model";
import { EXPLORERS, solscanUrl, type Explorer } from "@/lib/explorer";
import { formatDate, shortAddress } from "@/lib/format";
import { AMOUNT_PRESETS, checkBuyAmount, checkSlippage, PRIORITY, SLIPPAGE_PRESETS_BPS, type Priority } from "@/lib/swap";
import { ExplorerLink, setExplorerPreference } from "./explorer-link";
import { Icon } from "./icon";
import { useToast } from "./toast";

// Account pieces shared by the dashboard: the follow form, settings and the loading skeleton.

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  // A crashed route can send no body at all; report the status instead of a parse error.
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !body) throw new Error(body?.error ?? `The server couldn’t answer (error ${res.status}). Try again in a minute.`);
  return body;
}

export function Section({ id, title, count, children }: { id: string; title: string; count?: number; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="su-card min-w-0 gap-3">
      <h2 id={id} className="heading-2 m-0 flex items-baseline gap-2">
        {title}
        {count !== undefined && <span className="label text-muted">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

const ROW = "flex min-w-0 items-center justify-between gap-3 border-t border-line py-2 first:border-t-0";

export function FollowSection({ follows, onChange }: { follows: Follow[]; onChange: (f: Follow[]) => void }) {
  const [wallet, setWallet] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const w = wallet.trim();
    if (!isAddress(w)) return setError("That doesn’t look like a Solana wallet address.");
    try {
      onChange((await getJson<{ follows: Follow[] }>("/api/account/follows", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: w, label }) })).follows);
      setWallet("");
      setLabel("");
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(w: string) {
    onChange((await getJson<{ follows: Follow[] }>(`/api/account/follows?wallet=${w}`, { method: "DELETE" })).follows);
  }

  return (
    <Section id="acc-follow" title="Following" count={follows.length}>
      <form onSubmit={add} className="flex flex-col gap-2" noValidate>
        <div className="flex flex-wrap gap-2">
          <input className="su-input min-w-0 flex-[2_1_180px] font-mono" placeholder="Wallet address" value={wallet} onChange={(e) => setWallet(e.target.value)} aria-label="Wallet to follow" spellCheck={false} autoComplete="off" />
          <input className="su-input min-w-0 flex-[1_1_100px]" placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Label" maxLength={40} />
          <button type="submit" className="su-btn su-btn-primary su-btn-md">
            Follow
          </button>
        </div>
        {error && <p className="ck-help m-0 text-ev-against">{error}</p>}
      </form>
      {follows.length === 0 ? (
        <p className="body m-0 text-muted">Follow a wallet to see what it buys, with every token checked first.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {follows.map((f) => (
            <li key={f.wallet} className={ROW}>
              <ExplorerLink href={solscanUrl("account", f.wallet)} className="flex min-w-0 flex-col no-underline">
                <span className="title truncate">{f.label ?? shortAddress(f.wallet)}</span>
                <span className="label truncate text-muted">{shortAddress(f.wallet)} · since {formatDate(f.addedAt)}</span>
              </ExplorerLink>
              <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={() => remove(f.wallet)} aria-label={`Unfollow ${f.label ?? f.wallet}`}>
                <Icon name="x" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const LAMPORTS = 1_000_000_000;

export function SettingsSection({ account, onChange }: { account: Account; onChange: (a: Account) => void }) {
  const toast = useToast();
  // Shown from the save response at once; the parent's refetch can take a while.
  const [settings, setSettings] = useState(account.settings);
  const { defaultBuySol, slippageBps, priority, explorer } = settings;
  const [custom, setCustom] = useState(defaultBuySol !== null && !AMOUNT_PRESETS.includes(defaultBuySol as (typeof AMOUNT_PRESETS)[number]) ? String(defaultBuySol) : "");
  const [customSlippage, setCustomSlippage] = useState(
    slippageBps !== null && !SLIPPAGE_PRESETS_BPS.includes(slippageBps as (typeof SLIPPAGE_PRESETS_BPS)[number]) ? String(slippageBps / 100) : "",
  );

  // Saves one setting; the server keeps the rest as they are.
  async function save(change: Partial<AccountSettings>, message: string) {
    try {
      const { account: next } = await getJson<{ account: Account }>("/api/account", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: change }),
      });
      if (change.explorer) setExplorerPreference(change.explorer);
      setSettings(next.settings);
      onChange(next);
      toast({ title: "Saved", message });
    } catch (e) {
      toast({ title: "Couldn’t save", message: e instanceof Error ? e.message : "Try again in a moment." });
    }
  }

  function saveAmount(sol: number | null) {
    if (sol !== null && checkBuyAmount(sol)) return toast({ title: "Can’t save that amount", message: checkBuyAmount(sol)! });
    if (sol === null || AMOUNT_PRESETS.includes(sol as (typeof AMOUNT_PRESETS)[number])) setCustom("");
    void save({ defaultBuySol: sol }, sol === null ? "The buy panel will start on your last amount." : `The buy panel will start on ${sol} SOL.`);
  }

  function saveSlippage(bps: number | null) {
    if (bps !== null && checkSlippage(bps)) return toast({ title: "Can’t save that slippage", message: checkSlippage(bps)! });
    if (bps === null || SLIPPAGE_PRESETS_BPS.includes(bps as (typeof SLIPPAGE_PRESETS_BPS)[number])) setCustomSlippage("");
    void save({ slippageBps: bps }, bps === null ? "Jupiter will pick slippage for each token." : `Buys will allow up to ${bps / 100}% slippage.`);
  }

  const choice = (selected: boolean) => `su-btn su-btn-sm ${selected ? "su-btn-primary" : "su-btn-secondary"}`;

  return (
    <Section id="acc-settings" title="Settings">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <p className="label m-0 text-muted">Default buy amount</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={defaultBuySol === null} className={choice(defaultBuySol === null)} onClick={() => saveAmount(null)}>
              Last used
            </button>
            {AMOUNT_PRESETS.map((n) => (
              <button key={n} type="button" aria-pressed={defaultBuySol === n} className={choice(defaultBuySol === n)} onClick={() => saveAmount(n)}>
                {n} SOL
              </button>
            ))}
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                saveAmount(Number(custom.replace(",", ".")));
              }}
            >
              <input className="su-input h-8 w-[90px] font-mono" inputMode="decimal" placeholder="Other" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Other default amount in SOL" />
              <button type="submit" className="su-btn su-btn-ghost su-btn-sm" disabled={!custom}>
                Save
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="label m-0 text-muted">Slippage</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={slippageBps === null} className={choice(slippageBps === null)} onClick={() => saveSlippage(null)}>
              Auto
            </button>
            {SLIPPAGE_PRESETS_BPS.map((bps) => (
              <button key={bps} type="button" aria-pressed={slippageBps === bps} className={choice(slippageBps === bps)} onClick={() => saveSlippage(bps)}>
                {bps / 100}%
              </button>
            ))}
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                saveSlippage(Math.round(Number(customSlippage.replace(",", ".")) * 100));
              }}
            >
              <input className="su-input h-8 w-[90px] font-mono" inputMode="decimal" placeholder="Other %" value={customSlippage} onChange={(e) => setCustomSlippage(e.target.value)} aria-label="Other slippage in percent" />
              <button type="submit" className="su-btn su-btn-ghost su-btn-sm" disabled={!customSlippage}>
                Save
              </button>
            </form>
          </div>
          <p className="ck-help m-0">How far the price may move before a buy is cancelled. Auto lets Jupiter set it for each token.</p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="label m-0 text-muted">Priority fee</p>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(PRIORITY) as Priority[]).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={priority === p}
                className={choice(priority === p)}
                onClick={() => void save({ priority: p }, `Buys will use the ${PRIORITY[p].label} priority fee.`)}
              >
                {PRIORITY[p].label}
              </button>
            ))}
          </div>
          <p className="ck-help m-0">
            A higher fee helps a buy land when Solana is busy. {PRIORITY[priority].label} pays at most {PRIORITY[priority].maxLamports / LAMPORTS} SOL per buy.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="label m-0 text-muted">Block explorer</p>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(EXPLORERS) as Explorer[]).map((x) => (
              <button key={x} type="button" aria-pressed={explorer === x} className={choice(explorer === x)} onClick={() => void save({ explorer: x }, `Address and transaction links will open on ${EXPLORERS[x]}.`)}>
                {EXPLORERS[x]}
              </button>
            ))}
          </div>
          <p className="ck-help m-0">Where address and transaction links open. Downloaded PDFs keep Solscan links.</p>
        </div>
      </div>
    </Section>
  );
}

// Placeholder shaped like the account page while it loads, so nothing jumps
// when the data arrives.
export function AccountSkeleton() {
  const bar = (w: string, h = "h-4") => <span className={`ck-skeleton block ${h} ${w}`} />;
  const card = (rows: number) => (
    <div className="su-card min-w-0 gap-4">
      {bar("w-40", "h-7")}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {bar("w-1/3")}
            {bar("w-1/2", "h-3")}
          </div>
          {bar("w-8", "h-8")}
        </div>
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your account…</span>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-3">
          {bar("w-64 max-w-full", "h-10")}
          {bar("w-80 max-w-full")}
        </div>
        {bar("w-24", "h-10")}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {card(3)}
        {card(3)}
      </div>
      {card(2)}
    </div>
  );
}
