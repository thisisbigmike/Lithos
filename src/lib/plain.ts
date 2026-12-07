// The report in plain words: an overall rating, a few "in short" sentences and
// a yes/no safety checklist anyone can read without knowing crypto jargon.
// Built only from what the report already measured.

import type { EvidenceReport } from "./evidence";
import { compact, percent, usd } from "./format";
import { ISSUER_CONTROLLED } from "./swap";

export type CheckStatus = "pass" | "warn" | "fail" | "unknown";

export type SafetyCheck = {
  id: "mint" | "freeze" | "liquidity" | "trading" | "holders" | "developer" | "data" | "age";
  label: string;
  status: CheckStatus;
  detail: string;
};

export type Rating = { level: "ok" | "careful" | "danger" | "unknown"; title: string; text: string };

const money = (n: number) => (n >= 1_000_000 ? `$${compact(n)}` : usd(Math.round(n)));
const price = (n: number) => (n >= 1 ? usd(n) : `$${n.toPrecision(3)}`);

function authorityOn(report: EvidenceReport, id: "mintAuthority" | "freezeAuthority"): boolean | null {
  const values = report.checks?.find((c) => c.id === id)?.values ?? [];
  if (values.length === 0) return null;
  return values.some((v) => v.value === "On");
}

export function safetyChecks(report: EvidenceReport): SafetyCheck[] {
  const m = report.market ?? null;
  const issuer = ISSUER_CONTROLLED.has(report.mint);
  const checks: SafetyCheck[] = [];

  const mint = authorityOn(report, "mintAuthority");
  checks.push(
    mint === null
      ? { id: "mint", label: "Nobody can create more tokens", status: "unknown", detail: "We couldn’t read who controls the supply." }
      : mint
        ? issuer
          ? { id: "mint", label: "Nobody can create more tokens", status: "warn", detail: "The issuer can create more. That’s normal for stablecoins and wrapped tokens." }
          : { id: "mint", label: "Nobody can create more tokens", status: "fail", detail: "Someone can still create new tokens at any time, which makes yours worth less." }
        : { id: "mint", label: "Nobody can create more tokens", status: "pass", detail: "The supply is fixed. No new tokens can be made." },
  );

  const freeze = authorityOn(report, "freezeAuthority");
  checks.push(
    freeze === null
      ? { id: "freeze", label: "Nobody can freeze your tokens", status: "unknown", detail: "We couldn’t read who can freeze wallets." }
      : freeze
        ? issuer
          ? { id: "freeze", label: "Nobody can freeze your tokens", status: "warn", detail: "The issuer can freeze wallets. That’s normal for regulated stablecoins." }
          : { id: "freeze", label: "Nobody can freeze your tokens", status: "fail", detail: "Someone can freeze your tokens so you can’t sell them. This is a common scam." }
        : { id: "freeze", label: "Nobody can freeze your tokens", status: "pass", detail: "No one can stop you from selling." },
  );

  const liq = m?.liquidityUsd ?? null;
  checks.push(
    liq === null
      ? { id: "liquidity", label: "Enough money in the pool to sell", status: "unknown", detail: "We couldn’t find this token’s trading pools." }
      : liq >= 50_000
        ? { id: "liquidity", label: "Enough money in the pool to sell", status: "pass", detail: `${money(liq)} sits in its trading pools, so normal-sized sales go through smoothly.` }
        : liq >= 10_000
          ? { id: "liquidity", label: "Enough money in the pool to sell", status: "warn", detail: `Only ${money(liq)} in its pools. Bigger sales will move the price against you.` }
          : { id: "liquidity", label: "Enough money in the pool to sell", status: "fail", detail: `Just ${money(liq)} in its pools. Selling even a little can crash the price.` },
  );

  const vol = m?.volume24h ?? null;
  const ratio = vol !== null && liq ? vol / liq : null;
  const fewTraders = vol !== null && vol >= 20_000 && (m?.traders24h ?? Infinity) < 25;
  checks.push(
    ratio === null
      ? { id: "trading", label: "Trading looks real", status: "unknown", detail: "Not enough trading data to judge." }
      : fewTraders || ratio >= 10
        ? { id: "trading", label: "Trading looks real", status: "fail", detail: fewTraders ? "A handful of wallets make most of the trades, a sign of fake volume." : `Daily trading is ${Math.round(ratio)}× the money in its pools. That much usually means bots trading with themselves.` }
        : ratio >= 5
          ? { id: "trading", label: "Trading looks real", status: "warn", detail: `Daily trading is ${Math.round(ratio)}× the money in its pools, on the high side.` }
          : { id: "trading", label: "Trading looks real", status: "pass", detail: "Trading volume is in proportion to its liquidity." },
  );

  const top = report.snapshot?.top ?? null;
  const concentrated = top ? top.filter((h) => !h.label).reduce((s, h) => s + (h.pct ?? 0), 0) : null;
  checks.push(
    concentrated === null
      ? { id: "holders", label: "Not controlled by a few wallets", status: "unknown", detail: "We couldn’t count this token’s holders." }
      : concentrated >= 40
        ? { id: "holders", label: "Not controlled by a few wallets", status: "fail", detail: `The 10 biggest wallets (not counting pools and exchanges) hold ${percent(concentrated, 0)}. They could sell together and crash the price.` }
        : concentrated >= 25
          ? { id: "holders", label: "Not controlled by a few wallets", status: "warn", detail: `The 10 biggest wallets hold ${percent(concentrated, 0)} of the supply.` }
          : { id: "holders", label: "Not controlled by a few wallets", status: "pass", detail: `The 10 biggest wallets hold ${percent(concentrated, 0)}. Ownership is spread out.` },
  );

  const dev = report.developer;
  const devPct = dev ? (dev.snapshotHoldingPct ?? dev.holdingPct) : null;
  checks.push(
    !dev || devPct === null
      ? { id: "developer", label: "The creator isn’t sitting on a big bag", status: "unknown", detail: "CoinGecko doesn’t list the creator’s wallet for this token." }
      : devPct >= 10
        ? { id: "developer", label: "The creator isn’t sitting on a big bag", status: "fail", detail: `The creator still holds ${percent(devPct, 1)} and could dump it at any time.` }
        : devPct >= 2
          ? { id: "developer", label: "The creator isn’t sitting on a big bag", status: "warn", detail: `The creator still holds ${percent(devPct, 1)}.` }
          : { id: "developer", label: "The creator isn’t sitting on a big bag", status: "pass", detail: devPct === 0 ? "The creator holds none of it." : `The creator holds only ${percent(devPct, 1)}.` },
  );

  const conf = report.confidence;
  checks.push(
    !conf || conf.score === null
      ? { id: "data", label: "The numbers check out", status: "unknown", detail: "Too few sources answered to compare." }
      : conf.label === "High"
        ? { id: "data", label: "The numbers check out", status: "pass", detail: `CoinGecko and the blockchain agree (${conf.score}/100).` }
        : conf.label === "Medium"
          ? { id: "data", label: "The numbers check out", status: "warn", detail: `Some numbers differ between sources (${conf.score}/100). Trust screeners less for this token.` }
          : { id: "data", label: "The numbers check out", status: "fail", detail: `Sources disagree on several numbers (${conf.score}/100). Prices shown elsewhere may be wrong.` },
  );

  const launched = m?.launchedAt ? Date.parse(m.launchedAt) : null;
  const days = launched ? (Date.parse(report.generatedAt) - launched) / 86_400_000 : null;
  checks.push(
    days === null
      ? { id: "age", label: "Has some history", status: "unknown", detail: "We couldn’t tell when it started trading." }
      : days < 1
        ? { id: "age", label: "Has some history", status: "warn", detail: "It started trading less than a day ago. Brand-new tokens swing wildly." }
        : days < 7
          ? { id: "age", label: "Has some history", status: "warn", detail: `It started trading ${Math.floor(days)} ${Math.floor(days) === 1 ? "day" : "days"} ago.` }
          : { id: "age", label: "Has some history", status: "pass", detail: `It has been trading for ${Math.floor(days).toLocaleString("en-US")} days.` },
  );

  return checks;
}

export function overallRating(report: EvidenceReport, checks = safetyChecks(report)): Rating {
  if (!report.token || !report.market) return { level: "unknown", title: "Not enough data", text: "We couldn’t gather enough about this token to judge it." };
  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;
  if (fails > 0) return { level: "danger", title: "High risk", text: `${fails} serious ${fails === 1 ? "problem" : "problems"} found. Read them before you buy.` };
  if (warns > 0) return { level: "careful", title: "Be careful", text: `No serious problems, but ${warns} ${warns === 1 ? "thing deserves" : "things deserve"} a closer look.` };
  return { level: "ok", title: "No red flags found", text: "Its settings are safe and the numbers check out. That doesn’t make it a good investment." };
}

// Three to five short sentences: what it costs, how big it is, what the checks found.
export function inShort(report: EvidenceReport, checks = safetyChecks(report)): string[] {
  const m = report.market;
  const sym = report.token?.symbol ?? report.token?.name ?? "This token";
  const lines: string[] = [];
  if (m?.priceUsd != null) {
    const ch = m.priceChange24h;
    lines.push(`${sym} costs ${price(m.priceUsd)}${ch === null ? "." : `, ${ch >= 0 ? "up" : "down"} ${percent(Math.abs(ch), 1)} in the last 24 hours.`}`);
  }
  const size = m?.marketCapUsd ?? m?.fdvUsd ?? null;
  if (size !== null && m?.liquidityUsd != null) lines.push(`It’s worth about ${money(size)} in total, with ${money(m.liquidityUsd)} available to trade.`);
  const holders = report.snapshot && !report.snapshot.truncated ? report.snapshot.holderCount : report.token?.holderCount;
  if (holders) lines.push(`${holders.toLocaleString("en-US")} wallets hold it.`);
  const known = checks.filter((c) => c.status !== "unknown");
  if (known.length) lines.push(`${known.filter((c) => c.status === "pass").length} of ${known.length} safety checks pass.`);
  const worst = checks.find((c) => c.status === "fail") ?? checks.find((c) => c.status === "warn");
  if (worst) lines.push(`Watch out: ${worst.detail.charAt(0).toLowerCase()}${worst.detail.slice(1)}`);
  return lines;
}
