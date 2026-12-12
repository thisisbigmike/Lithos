"use client";

import { useSelectedWalletAccount } from "@solana/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { EvidenceReport } from "@/lib/evidence";
import { formatDate, usd } from "@/lib/format";
import { overallRating, safetyChecks, type Rating } from "@/lib/plain";
import { batchParam, parseAddresses, SCAN_CONCURRENCY } from "@/lib/scan";
import { Icon, type IconName } from "./icon";
import { ConnectDialog } from "./wallet/connect-dialog";
import { PayDialog, type PaymentIntent } from "./wallet/pay-dialog";
import { useSession } from "./wallet/wallet-providers";

type Allowance = { max: number; freeMax: number; passMax: number; signedIn: boolean; intent: PaymentIntent };

// One line per token: just enough to tell which ones need a closer look.
type Summary = { name: string; price: number | null; score: number | null; rating: Rating; note: string };
type Row = { mint: string; state: "queued" | "checking" | "done" | "notfound" | "failed"; summary?: Summary };

// Full class names, so Tailwind sees them.
const TONE: Record<Rating["level"], { chip: string; ink: string; icon: IconName }> = {
  ok: { chip: "bg-ev-strong-soft", ink: "text-ev-strong", icon: "shield-check" },
  careful: { chip: "bg-ev-check-soft", ink: "text-ev-check", icon: "circle-help" },
  danger: { chip: "bg-ev-against-soft", ink: "text-ev-against", icon: "triangle-alert" },
  unknown: { chip: "bg-ev-check-soft", ink: "text-ev-check", icon: "circle-help" },
};

const price = (n: number) => (n >= 1 ? usd(n) : `$${n.toPrecision(3)}`);

function summarize(report: EvidenceReport): Summary {
  const checks = safetyChecks(report);
  const rating = overallRating(report, checks);
  const worst = checks.find((c) => c.status === "fail") ?? checks.find((c) => c.status === "warn");
  const known = checks.filter((c) => c.status !== "unknown");
  return {
    name: report.token?.symbol || report.token?.name || "Unknown token",
    price: report.market?.priceUsd ?? null,
    score: report.confidence?.score ?? null,
    rating,
    note: worst ? worst.detail : `Passes ${known.filter((c) => c.status === "pass").length} of ${known.length} safety checks.`,
  };
}

// Checks several tokens at once: paste a list, see one row per token, open any
// row for its full report. Free visitors check 3 at a time; a scan pass allows 10.
export function BatchScan({ initial }: { initial: string[] }) {
  const router = useRouter();
  const { lead, setLead } = useSession();
  const [account] = useSelectedWalletAccount();
  const inputId = useId();
  const [text, setText] = useState(initial.join("\n"));
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [notice, setNotice] = useState<{ text: string; over?: string[] } | null>(null);
  const [dialog, setDialog] = useState<"signin" | "pay" | null>(null);
  const run = useRef(0);
  const started = useRef(false);

  const loadAllowance = useCallback(async () => {
    const res = await fetch("/api/scan/pass");
    if (res.ok) setAllowance((await res.json()) as Allowance);
  }, []);

  useEffect(() => {
    let live = true;
    fetch("/api/scan/pass")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => live && b && setAllowance(b as Allowance))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [lead]);

  const start = useCallback(
    (mints: string[]) => {
      const id = ++run.current;
      setNotice(null);
      setRows(mints.map((mint) => ({ mint, state: "queued" })));
      router.replace(`/scan?m=${batchParam(mints)}`, { scroll: false });
      const update = (mint: string, patch: Partial<Row>) => {
        if (run.current === id) setRows((rs) => rs.map((r) => (r.mint === mint ? { ...r, ...patch } : r)));
      };
      const queue = [...mints];
      const worker = async () => {
        for (let mint = queue.shift(); mint; mint = queue.shift()) {
          update(mint, { state: "checking" });
          try {
            const res = await fetch(`/api/report/${mint}`);
            if (!res.ok) throw new Error(String(res.status));
            const report = (await res.json()) as EvidenceReport;
            update(mint, report.token ? { state: "done", summary: summarize(report) } : { state: "notfound" });
          } catch {
            update(mint, { state: "failed" });
          }
        }
      };
      void Promise.all(Array.from({ length: Math.min(SCAN_CONCURRENCY, mints.length) }, worker));
    },
    [router],
  );

  // Coming back from a report: run the same list again (reports are cached, so it's quick).
  useEffect(() => {
    if (started.current || !allowance || initial.length === 0) return;
    started.current = true;
    start(initial.slice(0, allowance.max));
  }, [allowance, initial, start]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const max = allowance?.max ?? 3;
    const { valid, invalid } = parseAddresses(text);
    const skipped = invalid.length ? ` Skipped ${invalid.length} that ${invalid.length === 1 ? "isn’t a" : "aren’t"} Solana token address${invalid.length === 1 ? "" : "es"}.` : "";
    if (valid.length === 0) return setNotice({ text: `Paste at least one Solana token address.${skipped}` });
    if (valid.length > max) return setNotice({ text: `You pasted ${valid.length} addresses. You can check ${max} at once.${skipped}`, over: valid });
    start(valid);
    if (skipped) setNotice({ text: skipped.trim() });
  }

  const max = allowance?.max ?? 3;
  const passMax = allowance?.passMax ?? 10;
  const intent = allowance?.intent;
  const hasPass = max >= passMax;
  const batch = batchParam(rows.map((r) => r.mint));

  // The one way up to 10: sign in (free while payments are off), or buy a pass.
  const upgrade = hasPass ? null : !allowance?.signedIn ? (
    <button type="button" className="su-link label border-0 bg-transparent p-0" onClick={() => setDialog("signin")}>
      Sign in to check {passMax} at once{intent?.enabled ? "" : ", free during launch"}
    </button>
  ) : intent?.enabled ? (
    <button type="button" className="su-link label border-0 bg-transparent p-0" onClick={() => setDialog("pay")}>
      Check {passMax} at once with a scan pass · ${intent.usdc} for {intent.days} days
    </button>
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onSubmit} className="su-card gap-3" noValidate>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor={inputId} className="title">
            Paste up to {max} token addresses
          </label>
          <span className="label text-muted">
            {hasPass ? (intent?.activeUntil ? `Scan pass until ${formatDate(intent.activeUntil)}` : `${max} at once`) : `${max} at once · Free`}
          </span>
        </div>
        <textarea
          id={inputId}
          className="su-input min-h-[132px] resize-y py-3 font-mono text-[15px] leading-relaxed"
          placeholder={"One address per line\n2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{upgrade}</span>
          <button type="submit" className="su-btn su-btn-primary su-btn-lg">
            Check these tokens
          </button>
        </div>
        {notice && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-sm)] bg-ev-check-soft px-4 py-3">
            <Icon name="info" className="shrink-0" />
            <p className="body m-0 flex-1">{notice.text}</p>
            {notice.over && (
              <button type="button" className="su-btn su-btn-secondary su-btn-sm" onClick={() => start(notice.over!.slice(0, max))}>
                Check the first {max}
              </button>
            )}
          </div>
        )}
      </form>

      {rows.length > 0 && (
        <section aria-label="Results" className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-raised">
          {rows.map((r, i) => (
            <ResultRow key={r.mint} row={r} href={`/report/${r.mint}?batch=${batch}`} first={i === 0} />
          ))}
        </section>
      )}
      {rows.length > 0 && <p className="ck-help m-0">Open a row for its full report. Not financial advice.</p>}

      {dialog === "signin" && (
        <ConnectDialog
          quick
          onClose={() => setDialog(null)}
          onSignedIn={(address) => {
            setDialog(null);
            setLead(address);
          }}
        />
      )}
      {dialog === "pay" && intent && account && account.address === lead && (
        <PayDialog
          confirmUrl="/api/scan/pass"
          intent={intent}
          account={account}
          onClose={() => setDialog(null)}
          onPaid={() => {
            setDialog(null);
            void loadAllowance();
          }}
        />
      )}
      {dialog === "pay" && (!account || account.address !== lead) && <p className="body m-0 text-muted">Connect the wallet you signed in with to buy a scan pass.</p>}
    </div>
  );
}

function ResultRow({ row, href, first }: { row: Row; href: string; first: boolean }) {
  const border = first ? "" : "border-t border-line";
  const s = row.summary;
  if (row.state !== "done" || !s) {
    const text = { queued: "Waiting…", checking: "Checking…", done: "", notfound: "We couldn’t find this token", failed: "This check failed. Open it to try again." }[row.state];
    return (
      <Link href={href} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 text-ink no-underline ${border}`}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-mono text-sm">{row.mint.slice(0, 4)}…{row.mint.slice(-4)}</span>
          <span className="label text-muted">{text}</span>
        </span>
        <Icon name={row.state === "checking" || row.state === "queued" ? "clock" : "chevron-right"} className="text-muted" />
      </Link>
    );
  }
  const { chip, ink, icon } = TONE[s.rating.level];
  return (
    <Link
      href={href}
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-ink no-underline transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] sm:grid-cols-[minmax(0,1.1fr)_110px_minmax(0,2fr)_auto] ${border}`}
    >
      <span className="flex min-w-0 flex-col">
        <span className="title truncate">{s.name}</span>
        <span className="label text-muted">{s.price === null ? "No price" : price(s.price)}</span>
      </span>
      <span className="label hidden sm:block">
        <span className="font-mono text-base">{s.score ?? "–"}</span>
        <span className="text-muted"> / 100</span>
      </span>
      <span className="col-span-2 flex min-w-0 flex-col gap-1 sm:col-span-1">
        <span className={`label inline-flex w-fit items-center gap-1.5 rounded-[var(--radius-sm)] ${chip} px-2 py-1`}>
          <Icon name={icon} size={14} className={ink} />
          {s.rating.title}
        </span>
        <span className="label truncate text-muted">{s.note}</span>
      </span>
      <Icon name="chevron-right" className="hidden text-muted sm:block" />
    </Link>
  );
}
