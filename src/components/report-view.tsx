"use client";

import Link from "next/link";
import type { EvidenceReport } from "@/lib/evidence";
import { solscanUrl } from "@/lib/explorer";
import { ExplorerLink } from "./explorer-link";
import { compact, formatDate, formatDateTime, formatTimeUtc, percent, shortAddress, usd } from "@/lib/format";
import { countLevels, LEVEL_ORDER, type Level } from "@/lib/levels";
import { AddressChip } from "./address-chip";
import { EmptyState } from "./empty-state";
import { EvidenceCard } from "./evidence-card";
import { HoldingsTimeline } from "./holdings-timeline";
import { Icon } from "./icon";
import { LEVEL_META, LevelChip } from "./level";
import { BuyPanel } from "./buy-panel";
import { MoreDetail, RatingCard, ReportSection, SafetyChecklist, SectionNav } from "./plain-summary";
import { WatchButton } from "./watch-button";
import { CrossCheckTable, MarketHero, MarketStats, PoolsTable } from "./market-view";
import { useToast } from "./toast";
import { VerdictBlock } from "./verdict";

// Friendly lines for checks that were skipped or failed. Holder labels are a nice-to-have, so they're left out.
const MISSING_TEXT: Record<string, string> = {
  token: "Token info: we couldn’t read it right now.",
  market: "Market data: CoinGecko’s price and liquidity totals aren’t available right now.",
  pools: "Pools: CoinGecko’s pool list isn’t available right now.",
  metadata: "Metadata control: account details aren’t available right now.",
  snapshot: "Holder snapshot: the holder list isn’t available right now.",
  developerTrades: "Developer sales and transfers: wallet history isn’t available right now.",
  developerTransfers: "Developer sales and transfers: wallet history isn’t available right now.",
  developerActivity: "Developer activity: we couldn’t read the wallet’s latest transaction.",
};

export function ReportView({ report, sample = false, onRetry }: { report: EvidenceReport; sample?: boolean; onRetry?: () => void }) {
  const toast = useToast();
  const { token, developer, snapshot } = report;
  const name = token?.name ?? "this token";
  const symbol = token?.symbol ?? "";
  const signals = [...report.signals].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  const counts = countLevels(report.signals.map((s) => s.level));
  const missing = [...new Set([...report.missing, ...report.errors].map((m) => MISSING_TEXT[m.section]).filter(Boolean))];
  const kitHref = sample ? "/" : `/kit/new?token=${report.mint}`;
  // The takeover kit only makes sense once the developer looks gone.
  const devLeft = report.verdict === "strong" || report.verdict === "supports";
  // Notes the safety checklist doesn't already cover.
  const otherNotes = (report.warnings ?? []).filter((w) => /selling|changed|disagree/i.test(w.title));
  const compared = (report.checks ?? []).filter((c) => c.status === "match" || c.status === "mismatch").length;
  const disagreeing = (report.checks ?? []).filter((c) => c.status === "mismatch");
  const agreeing = compared - disagreeing.length;

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link copied", message: "Anyone with the link can open this report." });
    } catch {
      toast({ title: "Couldn’t copy", message: "Copy the address from your browser’s address bar instead." });
    }
  }

  return (
    <div className="mx-auto box-border flex max-w-[1200px] flex-col gap-8 px-[clamp(16px,4vw,48px)] pt-8">
      {sample && (
        <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-ev-check-soft px-5 py-4" role="note">
          <Icon name="info" className="mt-0.5" />
          <p className="body m-0">
            This is a sample report with made-up data.{" "}
            <Link href="/" className="su-link">
              Check your own token
            </Link>{" "}
            to see a real one.
          </p>
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1] text-balance">
            {name}
            {symbol && ` (${symbol})`}
          </h1>
          <div className="label flex flex-wrap items-center gap-2 text-muted">
            <span>Token address</span>
            <AddressChip address={report.mint} name="token address" explorer={sample ? undefined : "token"} />
            <span>· Generated {formatDateTime(report.generatedAt)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!sample && <WatchButton mint={report.mint} symbol={token?.symbol ?? null} name={token?.name ?? null} />}
          <button type="button" className="su-btn su-btn-secondary su-btn-lg" onClick={share}>
            <Icon name="share-2" size={18} />
            Share report
          </button>
          <Link href={sample ? "/" : "/#check"} className="su-btn su-btn-primary su-btn-lg">
            {sample ? "Check your own token" : "Check another token"}
          </Link>
        </div>
      </header>

      {/* Plain words first: our take, a few sentences and the price. */}
      <section id="summary" aria-label="Summary" className="flex scroll-mt-[136px] flex-col gap-4">
        {report.market !== undefined && <RatingCard report={report} />}
        {report.market !== undefined && <MarketHero report={report} />}
      </section>

      <SectionNav />

      {report.market && <BuyPanel report={report} sample={sample} />}

      {report.checks && (
        <ReportSection id="safety" title="Is it safe to hold?" lead="Eight yes-or-no questions about what most often goes wrong with Solana tokens. Problems come first.">
          <SafetyChecklist report={report} />
          {otherNotes.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="caption m-0 text-muted">Also worth knowing</p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {otherNotes.map((w) => (
                  <li key={w.title} className="body flex gap-2.5">
                    <Icon name="info" size={18} className="mt-1 shrink-0 text-muted" />
                    <span>
                      <span className="font-semibold">{w.title}.</span> <span className="text-muted">{w.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ReportSection>
      )}

      {report.market && (
        <ReportSection id="market" title="Market" lead="How much it costs, how big it is, and how much people trade it." aside={<p className="ck-datanote">Data by CoinGecko API</p>}>
          <MarketStats market={report.market} holders={snapshot && !snapshot.truncated ? snapshot.holderCount : (token?.holderCount ?? null)} asOf={report.generatedAt} />
          {report.market.pools.length > 0 && (
            <MoreDetail label={`Where it trades (${report.market.pools.length} ${report.market.pools.length === 1 ? "pool" : "pools"})`}>
              <PoolsTable market={report.market} sample={sample} />
            </MoreDetail>
          )}
        </ReportSection>
      )}

      {report.checks && (
        <ReportSection
          id="data"
          title="Can you trust these numbers?"
          lead="Different websites often show different numbers. We compare CoinGecko, its trading pools and the Solana blockchain itself."
        >
          <p className="title m-0">
            {agreeing} of {compared} numbers match.
            {disagreeing.length === 0 ? " Everything we could compare matches." : ""}
          </p>
          {disagreeing.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {disagreeing.map((c) => (
                <li key={c.id} className="flex gap-2.5 rounded-[var(--radius-md)] border border-[var(--ev-against)] bg-ev-against-soft p-3">
                  <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0 text-ev-against" />
                  <span className="body">
                    <span className="font-semibold">{c.label}:</span> {c.values.map((v) => `${v.source} says ${v.value}`).join(", ")}. <span className="text-muted">{c.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <MoreDetail label="See what each place says">
            <CrossCheckTable checks={report.checks} />
          </MoreDetail>
        </ReportSection>
      )}

      <ReportSection id="developer" title="Is the creator still around?" lead="The wallet that made this token: how much it still owns and what it has been doing. If it has left, the community can take the token over.">
        <VerdictBlock verdict={report.verdict} counts={counts} />
        <div className="grid gap-4 lg:grid-cols-2">
          {signals.map((s) => (
            <EvidenceCard key={s.title} signal={s} linked={!sample} />
          ))}
        </div>
        <MoreDetail label="What the creator sold, sent and did">
          {developer ? (
            <DeveloperSection report={report} sample={sample} />
          ) : (
            <EmptyState icon="circle-help" title="We couldn’t find the creator’s wallet" text="CoinGecko doesn’t say which wallet made this token." />
          )}
        </MoreDetail>
        <MoreDetail label="Who can still change the token">
          <ControlRows report={report} />
        </MoreDetail>
        <MoreDetail label="What the evidence levels mean">
          <dl className="m-0 grid gap-x-6 gap-y-3 lg:grid-cols-2">
            {(["strong", "supports", "against", "check"] as Level[]).map((l) => (
              <div key={l} className="flex flex-col gap-1">
                <dt>
                  <LevelChip level={l} />
                </dt>
                <dd className="body m-0 text-muted">{LEVEL_META[l].meaning}</dd>
              </div>
            ))}
          </dl>
        </MoreDetail>
      </ReportSection>

      <ReportSection
        id="holders"
        title="Who holds it"
        lead={snapshot ? `Every wallet holding ${symbol || "the token"} at ${formatTimeUtc(snapshot.takenAt)}, counted on the blockchain.` : "A count of every wallet that holds the token."}
      >
        <SnapshotSection report={report} sample={sample} />
      </ReportSection>

      {missing.length > 0 && (
        <section aria-labelledby="ck-missing" className="ck-empty gap-3">
          <Icon name="triangle-alert" size={24} />
          <h2 id="ck-missing" className="ck-empty-title">
            What we couldn’t check
          </h2>
          <ul className="body m-0 flex flex-col gap-1 pl-5 text-muted">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          {onRetry && (
            <button type="button" className="su-btn su-btn-secondary su-btn-md" onClick={onRetry}>
              Try again
            </button>
          )}
        </section>
      )}

      {devLeft && (
        <section data-theme="light" className="su-block su-block-accent min-h-0 gap-4 p-[clamp(24px,4vw,40px)]">
          <h2 className="heading-2 m-0">Is your community taking over this token?</h2>
          <p className="body m-0 max-w-[60ch]">
            The developer looks gone. A takeover kit turns this report into evidence for listing sites: publish your official links, collect holder support and get a
            ready-to-send request for each site.
          </p>
          <Link href={kitHref} className="su-btn su-btn-primary su-btn-lg self-start">
            {sample ? "Check your own token" : "Start a takeover kit"}
          </Link>
        </section>
      )}
    </div>
  );
}

function Stat({ label, children, help }: { label: string; children: React.ReactNode; help: React.ReactNode }) {
  return (
    <div className="su-card gap-2 p-4">
      <p className="caption m-0 text-muted">{label}</p>
      {children}
      <p className="ck-help">{help}</p>
    </div>
  );
}

function TxLink({ sig, sample }: { sig: string; sample: boolean }) {
  return sample ? (
    <span className="label">{shortAddress(sig)}</span>
  ) : (
    <ExplorerLink href={solscanUrl("tx", sig)} className="label text-link underline underline-offset-[3px]">
      {shortAddress(sig)}
    </ExplorerLink>
  );
}

function DeveloperSection({ report, sample }: { report: EvidenceReport; sample: boolean }) {
  const developer = report.developer!;
  const pct = developer.snapshotHoldingPct ?? developer.holdingPct;
  const big = "m-0 font-mono text-[clamp(22px,1.2vw+18px,28px)] leading-none font-medium";
  const mid = "m-0 font-mono text-xl leading-7 font-medium";
  const history = developer.walletHistoryChecked;
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
        <Stat label="Developer wallet" help="The wallet CoinGecko says made this token.">
          <span className="self-start">
            <AddressChip address={developer.address} name="developer wallet" explorer={sample ? undefined : "account"} />
          </span>
        </Stat>
        <Stat
          label="Owns today"
          help={`How much of all the tokens this wallet still owns. CoinGecko: ${developer.holdingPct === null ? "n/a" : `${developer.holdingPct}%`} · Snapshot: ${
            developer.snapshotHoldingPct === null ? "n/a" : percent(developer.snapshotHoldingPct)
          }`}
        >
          <p className={big}>{pct === null ? "—" : `${pct}%`}</p>
        </Stat>
        <Stat
          label="Last activity"
          help={
            <>
              The last time this wallet sent or got anything on Solana.
              {developer.lastActivity && (
                <>
                  {" "}
                  <TxLink sig={developer.lastActivity.signature} sample={sample} />
                </>
              )}
            </>
          }
        >
          <p className={mid}>{developer.lastActivity ? formatDate(developer.lastActivity.at) : "—"}</p>
        </Stat>
        <Stat label="Days silent" help="Days since it last did anything.">
          <p className={big}>{developer.daysInactive ?? "—"}</p>
        </Stat>
        <Stat label={`Sold in the last ${developer.lookbackDays} days`} help="How many tokens it sold, and what they were worth then.">
          {history ? (
            <p className={mid}>
              {compact(developer.soldAmount)} · {usd(Math.round(developer.soldUsd))}
            </p>
          ) : (
            <p className={`${mid} text-muted`}>Not available</p>
          )}
        </Stat>
      </div>

      {history && developer.holdingNow !== null && (
        <figure className="su-card m-0 gap-3">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <span className="title">Developer holdings, last {developer.lookbackDays} days</span>
            <span className="label flex flex-wrap gap-x-4 gap-y-1 text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-ev-supports" />
                Sale
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-ev-check" />
                Transfer
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0 w-2.5 border-t-2 border-dashed border-muted" />
                Last activity
              </span>
            </span>
          </figcaption>
          <HoldingsTimeline developer={developer} supply={report.supply} generatedAt={report.generatedAt} />
        </figure>
      )}

      {history && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="title m-0">Sales</h3>
            {developer.sells.length === 0 ? (
              <p className="body m-0 text-muted">No sales found in the last {developer.lookbackDays} days.</p>
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table ck-table-stack">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                      <th className="text-right">Value (USD)</th>
                      <th>Exchange</th>
                      <th>Transaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {developer.sells.map((s) => (
                      <tr key={s.tx}>
                        <td data-label="Date" className="label">{formatDate(s.at)}</td>
                        <td data-label="Amount" className="ck-num">{compact(s.amount)}</td>
                        <td data-label="Value (USD)" className="ck-num">{s.usd === null ? "—" : usd(s.usd)}</td>
                        <td data-label="Exchange">{s.dex ?? "—"}</td>
                        <td data-label="Transaction">
                          <TxLink sig={s.tx} sample={sample} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="title m-0">Transfers</h3>
            {developer.transfersOut.length === 0 ? (
              <p className="body m-0 text-muted">No transfers to other wallets in the last {developer.lookbackDays} days.</p>
            ) : (
              <div className="ck-table-wrap">
                <table className="ck-table ck-table-stack">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                      <th>Sent to</th>
                      <th>Transaction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {developer.transfersOut.map((t) => (
                      <tr key={`${t.tx}${t.to}`}>
                        <td data-label="Date" className="label">{formatDate(t.at)}</td>
                        <td data-label="Amount" className="ck-num">{t.amount === null ? "—" : compact(t.amount)}</td>
                        <td data-label="Sent to">
                          <AddressChip address={t.to} name="recipient wallet" explorer={sample ? undefined : "account"} />
                        </td>
                        <td data-label="Transaction">
                          <TxLink sig={t.tx} sample={sample} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

type ControlRow = { title: string; text: React.ReactNode; level: Level; chip: string };

function ControlRows({ report }: { report: EvidenceReport }) {
  const { metadata, developer, token } = report;
  const rows: ControlRow[] = [];

  if (!metadata) {
    rows.push({ title: "Name, logo and links (metadata)", text: "We couldn’t check who controls the metadata.", level: "check", chip: "Not checked" });
  } else if (metadata.mutable === false) {
    rows.push({ title: "Name, logo and links (metadata)", text: <><strong>Locked</strong>: nobody can change them.</>, level: "supports", chip: "Locked" });
  } else {
    const who = metadata.updateAuthorities.map(shortAddress).join(", ") || "Someone";
    const devControls = !!developer && metadata.updateAuthorities.includes(developer.address);
    rows.push({
      title: "Name, logo and links (metadata)",
      text: <><strong>Changeable</strong>: {devControls ? "the developer wallet" : who} can still change them.</>,
      level: devControls ? "against" : "check",
      chip: devControls ? "Changeable by the developer" : "Changeable",
    });
  }

  const authority = (title: string, value: string | null | undefined, off: string, on: string) => {
    if (value === "no") rows.push({ title, text: <><strong>Off</strong>: {off}</>, level: "supports", chip: "Off" });
    else if (value === "yes") rows.push({ title, text: <><strong>On</strong>: {on}</>, level: "against", chip: "On" });
    else rows.push({ title, text: "We couldn’t check this.", level: "check", chip: "Not checked" });
  };
  authority("Creating new tokens (mint authority)", token?.mintAuthority, "the supply is fixed.", "someone can still create more tokens.");
  authority("Freezing wallets (freeze authority)", token?.freezeAuthority, "no one can freeze holders’ tokens.", "someone can freeze tokens in any wallet.");

  return (
    <div className="su-card gap-0 px-6 py-0">
      {rows.map((r, i) => (
        <div key={r.title} className={`grid items-start gap-x-6 gap-y-2 py-5 lg:grid-cols-[minmax(0,1fr)_340px] ${i > 0 ? "border-t border-line" : ""}`}>
          <div className="flex flex-col gap-1">
            <p className="title m-0">{r.title}</p>
            <p className="body m-0 text-muted">{r.text}</p>
          </div>
          <div>
            <LevelChip level={r.level} label={r.chip} />
          </div>
        </div>
      ))}
    </div>
  );
}

const SHARE_BANDS: [key: string, label: string, color: string][] = [
  ["top_10", "Top 10", "var(--ink)"],
  ["11_20", "11–20", "var(--secondary)"],
  ["21_40", "21–40", "var(--ink-muted)"],
  ["rest", "Everyone else", "var(--border)"],
];

function SnapshotSection({ report, sample }: { report: EvidenceReport; sample: boolean }) {
  const toast = useToast();
  const { snapshot, token } = report;
  const dist = token?.distribution;

  async function copyHash() {
    if (!snapshot) return;
    try {
      await navigator.clipboard.writeText(snapshot.sha256);
      toast({ title: "Fingerprint copied" });
    } catch {
      toast({ title: "Couldn’t copy", message: "Select the fingerprint and copy it instead." });
    }
  }

  const shareCard = dist && (
    <div className="su-card gap-3">
      <p className="caption m-0 text-muted">Share of supply</p>
      <div
        className="flex h-4 gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label={SHARE_BANDS.filter(([k]) => dist[k] !== undefined)
          .map(([k, label]) => `${label} hold ${dist[k]}%`)
          .join(", ")}
      >
        {SHARE_BANDS.map(([k, , color]) => (dist[k] !== undefined ? <span key={k} style={{ width: `${dist[k]}%`, background: color }} /> : null))}
      </div>
      <ul className="label m-0 flex list-none flex-col gap-1.5 p-0">
        {SHARE_BANDS.filter(([k]) => dist[k] !== undefined).map(([k, label, color]) => (
          <li key={k} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5" style={{ background: color }} />
            <span className="flex-1">{label}</span>
            {percent(dist[k], 1)}
          </li>
        ))}
      </ul>
    </div>
  );

  if (!snapshot) {
    return shareCard ? <div className="max-w-[420px]">{shareCard}</div> : <p className="body m-0 text-muted">The holder snapshot isn’t available for this report.</p>;
  }

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="su-card gap-4">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-4">
            <div className="flex flex-col gap-1">
              <p className="caption m-0 text-muted">Holders</p>
              <p className="label m-0 text-[15px]">
                {snapshot.holderCount.toLocaleString("en-US")} wallets ({snapshot.accountCount.toLocaleString("en-US")} token accounts)
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="caption m-0 text-muted">Taken at</p>
              <p className="label m-0 text-[15px]">{formatDateTime(snapshot.takenAt)}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="caption m-0 text-muted">Fingerprint</p>
            <div className="flex items-start gap-2">
              <code className="ck-message flex-1 px-3 py-2">{snapshot.sha256}</code>
              <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-md" aria-label="Copy fingerprint" onClick={copyHash}>
                <Icon name="copy" />
              </button>
            </div>
            <p className="ck-help">A unique code for this exact list. If anyone changes a single number, the code changes too.</p>
          </div>
          {snapshot.truncated && <p className="ck-help">This token has more holders than we can list right now. The snapshot covers the first {snapshot.accountCount.toLocaleString("en-US")} token accounts.</p>}
        </div>
        {shareCard}
      </div>
      <div className="ck-table-wrap">
        <table className="ck-table ck-table-stack">
          <thead>
            <tr>
              <th>#</th>
              <th>Wallet</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Share of supply</th>
              <th>Label</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.top.map((h, i) => (
              <tr key={h.owner}>
                <td data-label="#" className="label">{i + 1}</td>
                <td data-label="Wallet">
                  <AddressChip address={h.owner} name="holder wallet" explorer={sample ? undefined : "account"} />
                </td>
                <td data-label="Amount" className="ck-num">{Number(h.amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>
                <td data-label="Share of supply" className="ck-num">{h.pct === null ? "—" : percent(h.pct)}</td>
                <td data-label="Label" className={h.label ? undefined : "text-muted"}>{h.label ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="ck-help">Some of the biggest owners are trading pools and exchanges, not people.</p>
        {!sample && (
          <div className="flex flex-wrap gap-2">
            <a href={`/api/snapshot/${report.mint}?format=xlsx`} className="su-btn su-btn-primary su-btn-md">
              <Icon name="download" size={18} />
              Holder list (spreadsheet)
            </a>
            <a href={`/api/snapshot/${report.mint}`} className="su-btn su-btn-secondary su-btn-md" title="The exact file whose SHA-256 Lithos records as evidence">
              <Icon name="download" size={18} />
              Canonical CSV
            </a>
          </div>
        )}
      </div>
    </>
  );
}
