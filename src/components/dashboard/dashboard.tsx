"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Account, Follow } from "@/lib/account/model";
import { BRAND } from "@/lib/brand";
import type { Flag, Holding } from "@/lib/dashboard";
import type { BuyRow, FeedRow, Portfolio, WatchRow } from "@/lib/dashboard-server";
import { solscanUrl } from "@/lib/explorer";
import { compact, formatDate, percent, shortAddress, usd } from "@/lib/format";
import { AccountButton } from "../account-button";
import { AccountSkeleton, FollowSection, getJson, SettingsSection } from "../account-view";
import { EmptyState } from "../empty-state";
import { ExplorerLink } from "../explorer-link";
import { Icon, type IconName } from "../icon";
import { MyKits } from "../kit/my-kits";
import { priceText } from "../market-view";
import { LithosMark } from "../lithos-mark";
import { useToast } from "../toast";
import { useSession } from "../wallet/wallet-providers";
import { AlertsCard } from "./alerts-card";
import { WatchdogList } from "./watchdog-tab";
import { AppShell, Avatar, type ShellTab } from "./shell";

// The signed-in home: what the wallet holds, what it watches, what followed
// wallets are trading, how its buys are doing, and its takeover kits. Every card
// loads on its own, so one slow source never holds up the rest.

const TABS = [
  { id: "overview", label: "Overview", icon: "layout-dashboard" },
  { id: "portfolio", label: "Portfolio", icon: "wallet" },
  { id: "watchlist", label: "Watchlist", icon: "eye" },
  { id: "following", label: "Following", icon: "users" },
  { id: "buys", label: "Buys", icon: "circle-check" },
  { id: "kits", label: "Takeover kits", icon: "shield-check" },
  { id: "settings", label: "Settings", icon: "sliders-horizontal" },
] as const satisfies readonly ShellTab[];
type Tab = (typeof TABS)[number]["id"];

// A small per-page cache, so switching tabs shows the last data at once and
// refreshes behind it.
const memo = new Map<string, unknown>();

function useData<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string }>(() => ({ url, data: url ? ((memo.get(url) as T) ?? null) : null, error: "" }));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    getJson<T>(url)
      .then((data) => {
        memo.set(url, data);
        if (live) setState({ url, data, error: "" });
      })
      .catch((e: Error) => live && setState((s) => ({ url, data: s.url === url ? s.data : null, error: e.message })));
    return () => {
      live = false;
    };
  }, [url, tick]);
  const current = state.url === url ? state : { url, data: url ? ((memo.get(url) as T) ?? null) : null, error: "" };
  return { data: current.data, error: current.error, reload: useCallback(() => setTick((t) => t + 1), []) };
}

export function Dashboard() {
  const { lead, loading, signOut } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const raw = params.get("tab");
  const tab: Tab = TABS.some((x) => x.id === raw) ? (raw as Tab) : "overview";
  const go = (t: string) => router.replace(t === "overview" ? "/dashboard" : `/dashboard?tab=${t}`, { scroll: false });
  const follows = useData<{ follows: Follow[] }>(lead ? "/api/account/follows" : null);

  if (loading) return <div className="mx-auto w-full max-w-[1200px] p-6"><AccountSkeleton /></div>;
  if (!lead) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[640px] flex-col justify-center gap-6 p-6">
        <Link href="/" className="group su-wordmark su-wordmark-md flex items-center gap-2 self-center no-underline">
          <LithosMark size={34} />
          {BRAND.name}
        </Link>
        <EmptyState
          icon="wallet"
          title="Sign in to see your dashboard"
          text="Your holdings with a risk check on each one, your watchlist, what the wallets you follow are buying, your buy history and your takeover kits. Signing in is free and can’t move funds."
          action={
            <div className="w-full max-w-[260px]">
              <AccountButton variant="menu" />
            </div>
          }
        />
      </div>
    );
  }

  return (
    <AppShell
      tabs={TABS}
      current={tab}
      onTab={go}
      wallet={lead}
      follows={follows.data?.follows ?? null}
      onCheck={() => router.replace(`/dashboard?tab=kits&new=${Date.now()}`, { scroll: false })}
      onSignOut={async () => {
        await signOut();
        toast({ title: "Signed out", message: "Sign in again with the same wallet to get your dashboard back." });
        router.push("/");
      }}
    >
      {tab === "overview" && <Overview go={go} />}
      {tab === "portfolio" && <PortfolioCard />}
      {tab === "watchlist" && <WatchCard />}
      {tab === "following" && <FollowingTab />}
      {tab === "buys" && <BuysCard />}
      {/* A fresh `new` value remounts the list with the check form open and focused. */}
      {tab === "kits" && (
        <>
          <MyKits key={params.get("new") ?? "list"} embedded startOpen={params.has("new")} />
          {lead && <WatchdogList lead={lead} />}
        </>
      )}
      {tab === "settings" && <SettingsTab />}
    </AppShell>
  );
}

function Overview({ go }: { go: (t: string) => void }) {
  return (
    <>
      <AlertsCard onMore={() => go("kits")} />
      <StatCards />
      <AllocationCard />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PortfolioCard limit={5} onMore={() => go("portfolio")} />
        <FeedCard limit={6} onMore={() => go("following")} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <WatchCard limit={5} onMore={() => go("watchlist")} />
        <BuysCard limit={4} onMore={() => go("buys")} />
      </div>
    </>
  );
}

function Card({ id, title, description, icon, more, onMore, children }: { id: string; title: string; description?: string; icon?: IconName; more?: string; onMore?: () => void; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="su-card min-w-0 gap-4 p-[clamp(16px,2vw,24px)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={id} className="title m-0 flex items-center gap-2">
            {icon && <Icon name={icon} size={18} />}
            {title}
          </h2>
          {description && <p className="label m-0 text-muted">{description}</p>}
        </div>
        {onMore && (
          <button type="button" className="su-btn su-btn-ghost su-btn-sm shrink-0" onClick={onMore}>
            {more ?? "See all"}
            <Icon name="chevron-right" size={16} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Rows({ n = 3 }: { n?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="flex flex-1 flex-col gap-2">
            <span className="ck-skeleton block h-4 w-1/3" />
            <span className="ck-skeleton block h-3 w-1/2" />
          </div>
          <span className="ck-skeleton block h-5 w-16" />
        </div>
      ))}
    </div>
  );
}

const Problem = ({ text, retry }: { text: string; retry?: () => void }) => (
  <p className="body m-0 flex flex-wrap items-center gap-2 text-muted">
    <Icon name="triangle-alert" size={18} className="text-ev-against" />
    {text}
    {retry && (
      <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={retry}>
        Try again
      </button>
    )}
  </p>
);

const ROW = "flex min-w-0 items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0";
const TONE: Record<Flag["severity"], string> = { danger: "against", caution: "check", info: "supports" };

function Flags({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <span key={f.label} className={`ck-level ck-level-${TONE[f.severity]} max-w-full px-1.5 py-0 text-[11px] whitespace-normal`}>
          {f.label}
        </span>
      ))}
    </span>
  );
}

const Change = ({ pct }: { pct: number | null }) =>
  pct === null ? <span className="label text-muted">—</span> : <span className={`label ${pct >= 0 ? "text-ev-strong" : "text-ev-against"}`}>{`${pct >= 0 ? "+" : ""}${percent(pct, 1)}`}</span>;

function StatCards() {
  const { data, error } = useData<Portfolio>("/api/dashboard/portfolio");
  const follows = useData<{ follows: Follow[] }>("/api/account/follows");
  const watch = useData<{ items: WatchRow[] }>("/api/dashboard/watchlist");
  const s = data?.summary;
  const up = (s?.change24hUsd ?? 0) >= 0;
  const cards: { label: string; icon: IconName; value: string | null; help: string; tone?: string }[] = [
    { label: "Portfolio value", icon: "wallet", value: s ? usd(Math.round(s.totalUsd)) : null, help: s ? `${s.count} ${s.count === 1 ? "token" : "tokens"} held` : "" },
    {
      label: "Today",
      icon: up ? "trending-up" : "trending-down",
      value: s ? (s.change24hUsd === null ? "—" : `${up ? "+" : "−"}${usd(Math.abs(Math.round(s.change24hUsd)))}`) : null,
      help: "Across tokens with a price",
      tone: s?.change24hUsd == null ? undefined : up ? "text-ev-strong" : "text-ev-against",
    },
    { label: "Serious risks", icon: "triangle-alert", value: s ? String(s.risky) : null, help: s ? (s.risky === 0 ? "None of your tokens" : `${s.risky} of your tokens need a look`) : "", tone: s && s.risky > 0 ? "text-ev-against" : undefined },
    {
      label: "Tracking",
      icon: "eye",
      value: follows.data && watch.data ? String(follows.data.follows.length + watch.data.items.length) : null,
      help: follows.data && watch.data ? `${follows.data.follows.length} wallets · ${watch.data.items.length} tokens` : "",
    },
  ];
  if (error) return <Problem text={error} />;
  return (
    <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="su-card min-w-0 gap-2 p-5">
          <div className="flex items-center justify-between gap-2">
            <dt className="label text-muted">{c.label}</dt>
            <Icon name={c.icon} size={18} className="text-muted" />
          </div>
          {c.value === null ? (
            <>
              <span className="ck-skeleton block h-8 w-28" />
              <span className="ck-skeleton block h-3 w-36" />
            </>
          ) : (
            <>
              <dd className={`m-0 text-[clamp(24px,1.6vw+18px,32px)] leading-tight font-extrabold ${c.tone ?? ""}`}>{c.value}</dd>
              <dd className="ck-help m-0">{c.help}</dd>
            </>
          )}
        </div>
      ))}
    </dl>
  );
}

// Where the money sits: one bar per holding, by share of the portfolio. Risky
// holdings are drawn in red so a big risky position stands out at a glance.
function AllocationCard() {
  const { data } = useData<Portfolio>("/api/dashboard/portfolio");
  const priced = (data?.holdings ?? []).filter((h) => (h.valueUsd ?? 0) > 0);
  const total = priced.reduce((sum, h) => sum + (h.valueUsd ?? 0), 0);
  const top = priced.slice(0, 8);
  const rest = priced.slice(8).reduce((sum, h) => sum + (h.valueUsd ?? 0), 0);
  const rows = [...top.map((h) => ({ key: h.mint, name: h.symbol ?? shortAddress(h.mint), value: h.valueUsd ?? 0, risky: h.flags.some((f) => f.severity === "danger") })), ...(rest > 0 ? [{ key: "rest", name: `${priced.length - 8} more`, value: rest, risky: false }] : [])];
  return (
    <Card id="dash-alloc" title="Where your money is" description="Share of your portfolio by token. Red bars carry serious risks.">
      {!data ? (
        <div className="flex h-[180px] items-end gap-3" aria-busy="true">
          {[60, 90, 40, 75, 30, 55].map((h, i) => (
            <span key={i} className="ck-skeleton block flex-1" style={{ height: `${h}%` }} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="body m-0 text-muted">Nothing with a market price in this wallet yet.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex h-[200px] items-end gap-[clamp(6px,1.2vw,16px)] border-b border-line" role="img" aria-label={rows.map((r) => `${r.name} ${percent((r.value / total) * 100, 1)}`).join(", ")}>
            {rows.map((r) => (
              <div key={r.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="label text-[11px] text-muted">{percent((r.value / total) * 100, 0)}</span>
                <span
                  className={`block w-full max-w-[56px] rounded-t-[var(--radius-sm)] ${r.risky ? "bg-ev-against" : "bg-accent"}`}
                  style={{ height: `${Math.max(2, (r.value / rows[0].value) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-[clamp(6px,1.2vw,16px)]" aria-hidden>
            {rows.map((r) => (
              <span key={r.key} className="label min-w-0 flex-1 truncate text-center text-[11px] text-muted">
                {r.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function PortfolioCard({ limit, onMore }: { limit?: number; onMore?: () => void }) {
  const { data, error, reload } = useData<Portfolio>("/api/dashboard/portfolio");
  const [showOther, setShowOther] = useState(false);
  const priced = data?.holdings.filter((h) => h.valueUsd !== null) ?? [];
  const other = data?.holdings.filter((h) => h.valueUsd === null) ?? [];
  const shown = limit ? priced.slice(0, limit) : priced;
  return (
    <Card id="dash-portfolio" title="Holdings" description="Every token in your wallet, with its share of the portfolio" onMore={onMore}>
      {error ? (
        <Problem text={error} retry={reload} />
      ) : !data ? (
        <Rows n={limit ?? 5} />
      ) : data.holdings.length === 0 ? (
        <p className="body m-0 text-muted">This wallet holds no tokens yet.</p>
      ) : (
        <>
          <ul className="m-0 list-none p-0">
            {shown.map((h) => (
              <HoldingRow key={h.mint} h={h} total={data.summary.totalUsd} />
            ))}
          </ul>
          {!limit && other.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <button type="button" className="su-btn su-btn-ghost su-btn-sm self-start" onClick={() => setShowOther(!showOther)} aria-expanded={showOther}>
                <Icon name={showOther ? "chevron-down" : "chevron-right"} size={16} />
                {other.length} {other.length === 1 ? "token" : "tokens"} with no market price
              </button>
              {showOther && (
                <ul className="m-0 list-none p-0">
                  {other.map((h) => (
                    <HoldingRow key={h.mint} h={h} total={data.summary.totalUsd} />
                  ))}
                </ul>
              )}
            </div>
          )}
          {limit && other.length > 0 && <p className="ck-help m-0">Plus {other.length} with no market price, often spam airdrops.</p>}
        </>
      )}
    </Card>
  );
}

function HoldingRow({ h, total }: { h: Holding; total: number }) {
  const share = h.valueUsd !== null && total > 0 ? (h.valueUsd / total) * 100 : null;
  const risky = h.flags.some((f) => f.severity === "danger");
  return (
    <li className="flex min-w-0 flex-col gap-2 border-t border-line py-3 first:border-t-0 first:pt-0">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link href={`/report/${h.mint}`} className="title truncate no-underline hover:underline">
            {h.symbol ? h.symbol.slice(0, 16) : shortAddress(h.mint)}
          </Link>
          <span className="label truncate text-muted">
            {compact(h.amount)}
            {h.priceUsd !== null && ` · ${priceText(h.priceUsd)}`}
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="title">{h.valueUsd === null ? "—" : usd(h.valueUsd >= 100 ? Math.round(h.valueUsd) : Number(h.valueUsd.toFixed(2)))}</span>
          <Change pct={h.change24h} />
        </div>
      </div>
      {share !== null && (
        <div className="flex items-center gap-3">
          <span className="ck-meter h-2 flex-1">
            <span className={`block h-full rounded-full ${risky ? "bg-ev-against" : "bg-accent"}`} style={{ width: `${Math.max(1, share)}%` }} />
          </span>
          <span className="label w-12 shrink-0 text-right text-[11px] text-muted">{percent(share, share < 10 ? 1 : 0)}</span>
        </div>
      )}
      <Flags flags={h.flags} />
    </li>
  );
}

function WatchCard({ limit, onMore }: { limit?: number; onMore?: () => void }) {
  const { data, error, reload } = useData<{ items: WatchRow[] }>("/api/dashboard/watchlist");
  const toast = useToast();
  async function remove(mint: string) {
    await getJson(`/api/account/watchlist?mint=${mint}`, { method: "DELETE" });
    memo.delete("/api/dashboard/watchlist");
    reload();
    toast({ title: "Removed from your watchlist", message: "" });
  }
  const items = data ? (limit ? data.items.slice(0, limit) : data.items) : [];
  return (
    <Card id="dash-watch" title="Watchlist" description="Live prices for tokens you watch" onMore={onMore}>
      {error ? (
        <Problem text={error} retry={reload} />
      ) : !data ? (
        <Rows n={limit ?? 4} />
      ) : data.items.length === 0 ? (
        <p className="body m-0 text-muted">Tap Watch on any token report to track it here.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {items.map((w) => (
            <li key={w.mint} className={ROW}>
              <Link href={`/report/${w.mint}`} className="flex min-w-0 flex-col no-underline hover:underline">
                <span className="title truncate">{w.symbol ? `$${w.symbol}` : (w.name ?? shortAddress(w.mint))}</span>
                <span className="label truncate text-muted">
                  {w.price ? priceText(w.price.priceUsd) : "No price"}
                  {w.price?.liquidityUsd != null && ` · liquidity ${usd(Math.round(w.price.liquidityUsd))}`}
                </span>
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                <Change pct={w.price?.change24h ?? null} />
                <Link href={`/report/${w.mint}#buy`} className="su-btn su-btn-secondary su-btn-sm no-underline">
                  Buy
                </Link>
                {!limit && (
                  <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={() => remove(w.mint)} aria-label={`Remove ${w.symbol ?? w.mint}`}>
                    <Icon name="x" size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function timeAgo(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 60) return `${m}m ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

function FeedCard({ limit, onMore }: { limit?: number; onMore?: () => void }) {
  const { data, error, reload } = useData<{ items: FeedRow[]; following: number }>("/api/dashboard/feed");
  const items = data ? (limit ? data.items.slice(0, limit) : data.items) : [];
  return (
    <Card id="dash-feed" title="Whale activity" description="Latest trades from wallets you follow, each token checked" onMore={onMore} more="Manage">
      {error ? (
        <Problem text={error} retry={reload} />
      ) : !data ? (
        <Rows n={limit ?? 5} />
      ) : data.following === 0 ? (
        <p className="body m-0 text-muted">Follow a wallet to see what it buys and sells here, with every token checked first.</p>
      ) : items.length === 0 ? (
        <p className="body m-0 text-muted">No trades from the wallets you follow in the last 7 days.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {items.map((f, i) => (
            // One transaction can hold several trades of the same token (split routes).
            <li key={`${f.wallet}:${f.tx}:${f.mint}:${f.side}:${i}`} className="flex min-w-0 items-start gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
              <Avatar text={f.label ?? f.wallet} size={34} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="body m-0 min-w-0 text-[15px] leading-snug">
                  <span className="font-semibold">{f.label ?? shortAddress(f.wallet)}</span> {f.side === "buy" ? "bought" : "sold"}{" "}
                  <Link href={`/report/${f.mint}`} className="font-semibold underline-offset-2 hover:underline">
                    {f.symbol ? f.symbol.slice(0, 16) : shortAddress(f.mint)}
                  </Link>
                  {f.usd !== null && <span className="text-muted"> · {usd(Math.round(f.usd))}</span>}
                </p>
                <span className="label text-[11px] text-muted">{timeAgo(f.at)}</span>
                <Flags flags={[...(f.soldShare !== null && f.soldShare >= 0.5 ? [{ severity: "caution" as const, label: `Already sold ${Math.round(f.soldShare * 100)}%` }] : []), ...f.flags.filter((x) => x.severity !== "info")]} />
              </div>
              {f.side === "buy" && (
                <Link href={`/report/${f.mint}#buy`} className="su-btn su-btn-secondary su-btn-sm shrink-0 no-underline" aria-label={`Check and copy this buy of ${f.symbol ?? f.mint}`}>
                  Copy
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function FollowingTab() {
  const { data, reload } = useData<{ follows: Follow[] }>("/api/account/follows");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <FeedCard />
      {data ? (
        <FollowSection
          follows={data.follows}
          onChange={() => {
            memo.delete("/api/dashboard/feed");
            memo.delete("/api/account/follows");
            reload();
          }}
        />
      ) : (
        <section className="su-card gap-3">
          <Rows n={3} />
        </section>
      )}
    </div>
  );
}

function BuysCard({ limit, onMore }: { limit?: number; onMore?: () => void }) {
  const { data, error, reload } = useData<{ buys: BuyRow[] }>("/api/dashboard/buys");
  const buys = data ? (limit ? data.buys.slice(0, limit) : data.buys) : [];
  return (
    <Card id="dash-buys" title="Your buys" description="Checked Buys and what each is worth now" onMore={onMore}>
      {error ? (
        <Problem text={error} retry={reload} />
      ) : !data ? (
        <Rows n={limit ?? 4} />
      ) : data.buys.length === 0 ? (
        <p className="body m-0 text-muted">Checked Buys you make on Lithos show up here, with what each is worth now.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {buys.map((b) => (
            <li key={b.signature} className={ROW}>
              <div className="flex min-w-0 flex-col">
                <Link href={`/report/${b.mint}`} className="title truncate no-underline hover:underline">
                  {b.symbol ? `$${b.symbol}` : shortAddress(b.mint)}
                </Link>
                <span className="label truncate text-muted">
                  {b.sol} SOL for {compact(b.outAmount)} · {formatDate(b.at)} ·{" "}
                  <ExplorerLink href={solscanUrl("tx", b.signature)} className="text-link underline underline-offset-[3px]">
                    tx
                  </ExplorerLink>
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                {b.pnl ? (
                  <>
                    <span className="title">{b.pnl.valueSol.toFixed(3)} SOL</span>
                    <Change pct={b.pnl.pnlPct} />
                  </>
                ) : (
                  <span className="label text-muted">No price</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SettingsTab() {
  const { data, reload } = useData<{ account: Account | null }>("/api/account");
  const { signOut } = useSession();
  const toast = useToast();
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {data?.account ? (
        <SettingsSection
          account={data.account}
          onChange={() => {
            memo.delete("/api/account");
            reload();
          }}
        />
      ) : (
        <section className="su-card gap-3">
          <Rows n={2} />
        </section>
      )}
      <section className="su-card min-w-0 gap-3">
        <h2 className="heading-2 m-0">Sign-in</h2>
        <p className="body m-0 text-muted">You sign in with your wallet. Google and email sign-in are coming and will join this same account.</p>
        <button
          type="button"
          className="su-btn su-btn-secondary su-btn-md self-start"
          onClick={async () => {
            await signOut();
            toast({ title: "Signed out", message: "Sign in again with the same wallet to get your dashboard back." });
          }}
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
