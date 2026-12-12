import type { EvidenceReport } from "@/lib/evidence";
import { solscanUrl } from "@/lib/explorer";
import { ExplorerLink } from "./explorer-link";
import { compact, formatDate, percent, usd } from "@/lib/format";
import type { CheckStatus, Confidence, CrossCheck, MarketData, Severity, Warning } from "@/lib/market";
import { Icon, type IconName } from "./icon";

// The market half of the report: headline numbers, how far they can be trusted,
// risk warnings, the cross-source table and the pools behind it.

export function priceText(n: number | null): string {
  if (n === null) return "—";
  if (n >= 1) return usd(n);
  // Tiny memecoin prices: keep three significant digits instead of rounding to $0.00.
  return `$${n.toPrecision(3)}`;
}

const money = (n: number | null) => (n === null ? "—" : n >= 1_000_000 ? `$${compact(n)}` : usd(Math.round(n)));

const CONFIDENCE_TONE: Record<Confidence["label"], string> = {
  High: "strong",
  Medium: "supports",
  Low: "against",
  "Not enough data": "check",
};

const CONFIDENCE_TEXT: Record<Confidence["label"], string> = {
  High: "CoinGecko, its pools and the blockchain agree on almost everything.",
  Medium: "Some numbers don’t match between places. Look at the table before you trust other sites.",
  Low: "Lots of numbers don’t match. Other sites may be showing wrong numbers for this token.",
  "Not enough data": "Too few places answered to double-check this token.",
};

export function MarketHero({ report }: { report: EvidenceReport }) {
  const m = report.market;
  const c = report.confidence;
  const change = m?.priceChange24h ?? null;
  const dangers = (report.warnings ?? []).filter((w) => w.severity === "danger").length;
  return (
    <section aria-label="Summary" className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className="su-card min-w-0 gap-3 p-[clamp(20px,3vw,32px)]">
        <p className="caption m-0 text-muted">Price</p>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="m-0 text-[clamp(30px,5vw+12px,56px)] leading-none font-extrabold tracking-[-0.02em] [font-stretch:112%]">{priceText(m?.priceUsd ?? null)}</p>
          {change !== null && (
            <span className={`ck-level ${change >= 0 ? "ck-level-strong" : "ck-level-against"}`}>
              <Icon name={change >= 0 ? "trending-up" : "trending-down"} size={16} />
              {change >= 0 ? "+" : ""}
              {percent(change, 1)} 24h
            </span>
          )}
        </div>
        <p className="body m-0 text-muted">
          {dangers > 0 ? `${dangers} serious ${dangers === 1 ? "risk" : "risks"} found. ` : "No serious risks found. "}
          {(report.warnings ?? []).length > dangers ? `${(report.warnings ?? []).length - dangers} more to note below.` : ""}
        </p>
      </div>
      {c && <ConfidenceCard confidence={c} />}
    </section>
  );
}

export function ConfidenceCard({ confidence }: { confidence: Confidence }) {
  const tone = CONFIDENCE_TONE[confidence.label];
  return (
    <div className={`ck-verdict ck-verdict-${tone} min-w-0 gap-3 p-[clamp(20px,3vw,32px)]`}>
      <p className="label m-0 flex items-center gap-1.5">
        <Icon name="git-compare" size={16} />
        Data confidence
      </p>
      <p className="ck-verdict-title m-0 text-[clamp(24px,4vw+12px,44px)]">
        {confidence.score === null ? "Not enough data" : `${confidence.score} / 100 · ${confidence.label}`}
      </p>
      <p className="ck-verdict-text">
        {CONFIDENCE_TEXT[confidence.label]}{" "}
        {confidence.compared > 0 && `${confidence.compared - confidence.mismatches} of ${confidence.compared} numbers match.`}
      </p>
    </div>
  );
}

export function MarketStats({ market, holders, asOf }: { market: MarketData; holders: number | null; asOf: string }) {
  const stats: [string, string, string][] = [
    ["Worth in total", market.marketCapUsd !== null ? money(market.marketCapUsd) : "Not confirmed", market.marketCapUsd !== null ? "Price × tokens out there (market cap)" : `If every token existed: ${money(market.fdvUsd)}`],
    ["Money in its pools", money(market.liquidityUsd), `Ready for trading in ${market.pools.length} ${market.pools.length === 1 ? "pool" : "pools"} (liquidity)`],
    ["Traded today", money(market.volume24h), market.liquidityUsd ? `${(market.volume24h ?? 0) > 0 ? ((market.volume24h ?? 0) / market.liquidityUsd).toFixed(1) : "0"}× the money in its pools` : "—"],
    ["Trades today", market.trades24h === null ? "—" : market.trades24h.toLocaleString("en-US"), market.traders24h === null ? "—" : `By up to ${market.traders24h.toLocaleString("en-US")} wallets`],
    ["Wallets that own it", holders === null ? "—" : holders.toLocaleString("en-US"), "Counted on the blockchain when we can"],
    ["Started trading", market.launchedAt ? formatDate(market.launchedAt) : "—", market.launchedAt ? age(market.launchedAt, asOf) : "—"],
  ];
  return (
    <dl className="m-0 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {stats.map(([label, value, help]) => (
        <div key={label} className="su-card min-w-0 gap-1 p-4">
          <dt className="caption text-muted">{label}</dt>
          <dd className="m-0 text-[clamp(18px,0.8vw+15px,22px)] leading-tight font-bold [overflow-wrap:anywhere]">{value}</dd>
          <dd className="ck-help m-0">{help}</dd>
        </div>
      ))}
    </dl>
  );
}

// Age when the report was generated, so the page reads the same on server and client.
function age(iso: string, asOf: string): string {
  const days = Math.floor((Date.parse(asOf) - Date.parse(iso)) / 86_400_000);
  return days < 1 ? "Less than a day old" : days === 1 ? "1 day old" : `${days.toLocaleString("en-US")} days old`;
}

const SEVERITY_META: Record<Severity, { label: string; tone: string; icon: IconName }> = {
  danger: { label: "Danger", tone: "against", icon: "triangle-alert" },
  caution: { label: "Caution", tone: "check", icon: "circle-help" },
  info: { label: "Note", tone: "supports", icon: "info" },
};

export function WarningsList({ warnings }: { warnings: Warning[] }) {
  if (warnings.length === 0) {
    return (
      <div className="su-card flex-row items-start gap-3 px-6 py-4">
        <Icon name="shield-check" className="mt-0.5 shrink-0 text-ev-strong" />
        <p className="body m-0">No warnings. That doesn’t mean it’s safe, just that none of our checks found a problem.</p>
      </div>
    );
  }
  return (
    <ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
      {warnings.map((w) => {
        const meta = SEVERITY_META[w.severity];
        return (
          <li key={w.title} className="ck-card">
            <span className={`ck-level ck-level-${meta.tone}`}>
              <Icon name={meta.icon} size={16} />
              {meta.label}
            </span>
            <h3 className="ck-card-title">{w.title}</h3>
            <p className="ck-card-text">{w.detail}</p>
            <p className="ck-source">Source: {w.source}</p>
          </li>
        );
      })}
    </ul>
  );
}

const STATUS_META: Record<CheckStatus, { label: string; tone: string; icon: IconName }> = {
  match: { label: "Agree", tone: "strong", icon: "circle-check" },
  mismatch: { label: "Disagree", tone: "against", icon: "triangle-alert" },
  "one-source": { label: "One source", tone: "check", icon: "minus" },
  missing: { label: "No data", tone: "check", icon: "circle-help" },
};

export function CrossCheckTable({ checks }: { checks: CrossCheck[] }) {
  return (
    <div className="ck-table-wrap">
      <table className="ck-table ck-table-stack">
        <thead>
          <tr>
            <th>Check</th>
            <th>Result</th>
            <th>What each source says</th>
            <th>What it means</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => {
            const meta = STATUS_META[c.status];
            return (
              <tr key={c.id}>
                <td data-label="Check" className="font-bold">
                  {c.label}
                </td>
                <td data-label="Result">
                  <span className={`ck-level ck-level-${meta.tone}`}>
                    <Icon name={meta.icon} size={16} />
                    {meta.label}
                  </span>
                </td>
                <td data-label="Sources">
                  <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {c.values.length === 0 ? (
                      <li className="text-muted">—</li>
                    ) : (
                      c.values.map((v) => (
                        <li key={v.source} className="label">
                          <span className="text-muted">{v.source}:</span> {v.value}
                        </li>
                      ))
                    )}
                  </ul>
                </td>
                <td data-label="Meaning" className="whitespace-normal text-muted">
                  {c.detail}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PoolsTable({ market, sample }: { market: MarketData; sample: boolean }) {
  return (
    <div className="ck-table-wrap">
      <table className="ck-table ck-table-stack">
        <thead>
          <tr>
            <th>Pool</th>
            <th>Exchange</th>
            <th className="text-right">Price</th>
            <th className="text-right">Liquidity</th>
            <th className="text-right">24h volume</th>
            <th className="text-right">24h trades</th>
          </tr>
        </thead>
        <tbody>
          {market.pools.map((p) => (
            <tr key={p.address}>
              <td data-label="Pool">
                {sample ? (
                  <span className="label">{p.name}</span>
                ) : (
                  <ExplorerLink href={solscanUrl("account", p.address)} className="label text-link underline underline-offset-[3px]">
                    {p.name}
                  </ExplorerLink>
                )}
              </td>
              <td data-label="Exchange" className="capitalize">
                {p.dex?.replace(/[-_]/g, " ") ?? "—"}
              </td>
              <td data-label="Price" className="ck-num">
                {priceText(p.priceUsd)}
              </td>
              <td data-label="Liquidity" className="ck-num">
                {money(p.liquidityUsd)}
              </td>
              <td data-label="24h volume" className="ck-num">
                {money(p.volume24h)}
              </td>
              <td data-label="24h trades" className="ck-num">
                {p.trades24h === null ? "—" : p.trades24h.toLocaleString("en-US")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
