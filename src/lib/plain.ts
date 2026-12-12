// The report in plain words: an overall rating, a few "in short" sentences and
// a yes/no safety checklist, in words simple enough for a child: short
// sentences, everyday words, no crypto jargon.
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
      ? { id: "mint", label: "No one can make more tokens", status: "unknown", detail: "We couldn’t see who can make more." }
      : mint
        ? issuer
          ? { id: "mint", label: "No one can make more tokens", status: "warn", detail: "The company behind it can make more. That’s normal for digital dollars and wrapped coins." }
          : { id: "mint", label: "No one can make more tokens", status: "fail", detail: "Someone can still make new tokens. More tokens means each one you own is worth less, like printing extra money." }
        : { id: "mint", label: "No one can make more tokens", status: "pass", detail: "The number of tokens is locked. No one can make more." },
  );

  const freeze = authorityOn(report, "freezeAuthority");
  checks.push(
    freeze === null
      ? { id: "freeze", label: "No one can lock your tokens", status: "unknown", detail: "We couldn’t see who can lock wallets." }
      : freeze
        ? issuer
          ? { id: "freeze", label: "No one can lock your tokens", status: "warn", detail: "The company behind it can lock wallets. That’s normal for digital dollars run by companies." }
          : { id: "freeze", label: "No one can lock your tokens", status: "fail", detail: "Someone can lock your tokens so you can’t sell them. Scammers do this a lot." }
        : { id: "freeze", label: "No one can lock your tokens", status: "pass", detail: "No one can stop you from selling." },
  );

  const liq = m?.liquidityUsd ?? null;
  checks.push(
    liq === null
      ? { id: "liquidity", label: "There’s money ready to buy yours", status: "unknown", detail: "We couldn’t find where this token is traded." }
      : liq >= 50_000
        ? { id: "liquidity", label: "There’s money ready to buy yours", status: "pass", detail: `Its trading pools hold ${money(liq)}, so you can sell without the price dropping much.` }
        : liq >= 10_000
          ? { id: "liquidity", label: "There’s money ready to buy yours", status: "warn", detail: `Its pools hold only ${money(liq)}. If you sell a lot, the price drops.` }
          : { id: "liquidity", label: "There’s money ready to buy yours", status: "fail", detail: `Its pools hold just ${money(liq)}. Selling even a little can make the price fall hard.` },
  );

  const vol = m?.volume24h ?? null;
  const ratio = vol !== null && liq ? vol / liq : null;
  const fewTraders = vol !== null && vol >= 20_000 && (m?.traders24h ?? Infinity) < 25;
  checks.push(
    ratio === null
      ? { id: "trading", label: "The trading looks real", status: "unknown", detail: "There’s not enough trading to tell." }
      : fewTraders || ratio >= 10
        ? { id: "trading", label: "The trading looks real", status: "fail", detail: fewTraders ? "Just a few wallets do most of the buying and selling. That’s often fake trading to look busy." : `People traded ${Math.round(ratio)}× more than its pools hold today. That’s usually robots trading with themselves to look busy.` }
        : ratio >= 5
          ? { id: "trading", label: "The trading looks real", status: "warn", detail: `People traded ${Math.round(ratio)}× what its pools hold today. That’s a lot.` }
          : { id: "trading", label: "The trading looks real", status: "pass", detail: "The amount of trading fits the size of its pools." },
  );

  const top = report.snapshot?.top ?? null;
  const concentrated = top ? top.filter((h) => !h.label).reduce((s, h) => s + (h.pct ?? 0), 0) : null;
  checks.push(
    concentrated === null
      ? { id: "holders", label: "Not owned by just a few wallets", status: "unknown", detail: "We couldn’t count who owns it." }
      : concentrated >= 40
        ? { id: "holders", label: "Not owned by just a few wallets", status: "fail", detail: `The 10 biggest wallets own ${percent(concentrated, 0)} of it (not counting pools and exchanges). If they sell together, the price crashes.` }
        : concentrated >= 25
          ? { id: "holders", label: "Not owned by just a few wallets", status: "warn", detail: `The 10 biggest wallets own ${percent(concentrated, 0)} of it.` }
          : { id: "holders", label: "Not owned by just a few wallets", status: "pass", detail: `The 10 biggest wallets own only ${percent(concentrated, 0)}. Lots of people share it.` },
  );

  const dev = report.developer;
  const devPct = dev ? (dev.snapshotHoldingPct ?? dev.holdingPct) : null;
  checks.push(
    !dev || devPct === null
      ? { id: "developer", label: "The creator doesn’t own a big pile", status: "unknown", detail: "CoinGecko doesn’t say which wallet made this token." }
      : devPct >= 10
        ? { id: "developer", label: "The creator doesn’t own a big pile", status: "fail", detail: `The creator still owns ${percent(devPct, 1)}. They could sell it all at once.` }
        : devPct >= 2
          ? { id: "developer", label: "The creator doesn’t own a big pile", status: "warn", detail: `The creator still owns ${percent(devPct, 1)}.` }
          : { id: "developer", label: "The creator doesn’t own a big pile", status: "pass", detail: devPct === 0 ? "The creator owns none of it." : `The creator owns only ${percent(devPct, 1)}.` },
  );

  const conf = report.confidence;
  checks.push(
    !conf || conf.score === null
      ? { id: "data", label: "The numbers match", status: "unknown", detail: "Too few places answered to compare." }
      : conf.label === "High"
        ? { id: "data", label: "The numbers match", status: "pass", detail: `CoinGecko and the blockchain say the same thing (${conf.score}/100).` }
        : conf.label === "Medium"
          ? { id: "data", label: "The numbers match", status: "warn", detail: `Some numbers don’t match between places (${conf.score}/100). Double-check prices you see on other sites.` }
          : { id: "data", label: "The numbers match", status: "fail", detail: `Lots of numbers don’t match (${conf.score}/100). Prices on other sites might be wrong.` },
  );

  const launched = m?.launchedAt ? Date.parse(m.launchedAt) : null;
  const days = launched ? (Date.parse(report.generatedAt) - launched) / 86_400_000 : null;
  checks.push(
    days === null
      ? { id: "age", label: "It’s been around a while", status: "unknown", detail: "We couldn’t tell when it started trading." }
      : days < 1
        ? { id: "age", label: "It’s been around a while", status: "warn", detail: "It started trading less than a day ago. Brand-new tokens jump up and down a lot." }
        : days < 7
          ? { id: "age", label: "It’s been around a while", status: "warn", detail: `It started trading ${Math.floor(days)} ${Math.floor(days) === 1 ? "day" : "days"} ago.` }
          : { id: "age", label: "It’s been around a while", status: "pass", detail: `It has been trading for ${Math.floor(days).toLocaleString("en-US")} days.` },
  );

  return checks;
}

export function overallRating(report: EvidenceReport, checks = safetyChecks(report)): Rating {
  if (!report.token || !report.market) return { level: "unknown", title: "Not enough data", text: "We couldn’t learn enough about this token to judge it." };
  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;
  if (fails > 0) return { level: "danger", title: "High risk", text: `We found ${fails} big ${fails === 1 ? "problem" : "problems"}. Read them before you buy.` };
  if (warns > 0) return { level: "careful", title: "Be careful", text: `No big problems, but ${warns} ${warns === 1 ? "thing needs" : "things need"} a second look.` };
  return { level: "ok", title: "No red flags found", text: "Nothing looks wrong. That doesn’t mean the price will go up." };
}

// Three to five short sentences: what it costs, how big it is, what the checks found.
export function inShort(report: EvidenceReport, checks = safetyChecks(report)): string[] {
  const m = report.market;
  const sym = report.token?.symbol ?? report.token?.name ?? "This token";
  const lines: string[] = [];
  if (m?.priceUsd != null) {
    const ch = m.priceChange24h;
    lines.push(`One ${sym} costs ${price(m.priceUsd)}.${ch === null ? "" : ` That’s ${ch >= 0 ? "up" : "down"} ${percent(Math.abs(ch), 1)} since yesterday.`}`);
  }
  const size = m?.marketCapUsd ?? m?.fdvUsd ?? null;
  if (size !== null && m?.liquidityUsd != null) lines.push(`All of it together is worth about ${money(size)}. Its pools hold ${money(m.liquidityUsd)} for trading.`);
  const holders = report.snapshot && !report.snapshot.truncated ? report.snapshot.holderCount : report.token?.holderCount;
  if (holders) lines.push(`${holders.toLocaleString("en-US")} wallets own some.`);
  const known = checks.filter((c) => c.status !== "unknown");
  if (known.length) lines.push(`It passes ${known.filter((c) => c.status === "pass").length} of ${known.length} safety checks.`);
  const worst = checks.find((c) => c.status === "fail") ?? checks.find((c) => c.status === "warn");
  if (worst) lines.push(`Watch out: ${worst.detail.charAt(0).toLowerCase()}${worst.detail.slice(1)}`);
  return lines;
}
