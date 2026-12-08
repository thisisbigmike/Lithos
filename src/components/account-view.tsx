"use client";

import { isAddress } from "@solana/kit";
import { useState } from "react";
import type { Account, Follow } from "@/lib/account/model";
import { formatDate, shortAddress } from "@/lib/format";
import { AMOUNT_PRESETS, checkBuyAmount } from "@/lib/swap";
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
              <a href={`https://solscan.io/account/${f.wallet}`} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-col no-underline">
                <span className="title truncate">{f.label ?? shortAddress(f.wallet)}</span>
                <span className="label truncate text-muted">{shortAddress(f.wallet)} · since {formatDate(f.addedAt)}</span>
              </a>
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

export function SettingsSection({ account, onChange }: { account: Account; onChange: (a: Account) => void }) {
  const toast = useToast();
  const current = account.settings.defaultBuySol;
  const [custom, setCustom] = useState(current !== null && !AMOUNT_PRESETS.includes(current as (typeof AMOUNT_PRESETS)[number]) ? String(current) : "");

  async function save(sol: number | null) {
    if (sol !== null && checkBuyAmount(sol)) return toast({ title: "Can’t save that amount", message: checkBuyAmount(sol)! });
    const { account: next } = await getJson<{ account: Account }>("/api/account", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ settings: { defaultBuySol: sol } }),
    });
    onChange(next);
    toast({ title: "Saved", message: sol === null ? "The buy panel will start on your last amount." : `The buy panel will start on ${sol} SOL.` });
  }

  return (
    <Section id="acc-settings" title="Settings">
      <p className="label m-0 text-muted">Default buy amount</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={current === null} className={`su-btn su-btn-sm ${current === null ? "su-btn-primary" : "su-btn-secondary"}`} onClick={() => save(null)}>
          Last used
        </button>
        {AMOUNT_PRESETS.map((n) => (
          <button key={n} type="button" aria-pressed={current === n} className={`su-btn su-btn-sm ${current === n ? "su-btn-primary" : "su-btn-secondary"}`} onClick={() => save(n)}>
            {n} SOL
          </button>
        ))}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(Number(custom.replace(",", ".")));
          }}
        >
          <input className="su-input h-8 w-[90px] font-mono" inputMode="decimal" placeholder="Other" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Other default amount in SOL" />
          <button type="submit" className="su-btn su-btn-ghost su-btn-sm" disabled={!custom}>
            Save
          </button>
        </form>
      </div>
      <p className="ck-help m-0">More sign-in options (Google and email) are coming. They’ll join this same account.</p>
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
