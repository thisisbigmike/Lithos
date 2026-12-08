"use client";

import { getBase58Decoder, getBase64Encoder } from "@solana/kit";
import { useSelectedWalletAccount, useSignAndSendTransaction } from "@solana/react";
import type { UiWalletAccount } from "@wallet-standard/react";
import { useEffect, useRef, useState } from "react";
import type { EvidenceReport } from "@/lib/evidence";
import { solscanUrl } from "@/lib/explorer";
import { compact } from "@/lib/format";
import { AMOUNT_PRESETS, buyGate, checkBuyAmount, DEFAULT_BUY_OPTIONS, isPriority, type BuyOptions, type SwapQuote } from "@/lib/swap";
import { ExplorerLink } from "./explorer-link";
import { Icon } from "./icon";
import { ConnectDialog, isUserRejection } from "./wallet/connect-dialog";
import { useSession } from "./wallet/wallet-providers";

// Checked Buy: buy the token from its report in one click plus the wallet's own
// approve. The report decides what's allowed (see buyGate); the swap is built by
// Jupiter and signed and sent by the buyer's wallet, so no funds pass through us.

const AMOUNT_KEY = "ck-buy-sol";
const QUOTE_REFRESH_MS = 20_000;
// From this much price impact the buyer is losing a noticeable share to the pool.
const HIGH_IMPACT_PCT = 3;

type Status =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "wallet" }
  | { kind: "sending"; signature: string }
  | { kind: "done"; signature: string; amount: number }
  | { kind: "failed"; message: string; signature?: string };

export function BuyPanel({ report, sample = false }: { report: EvidenceReport; sample?: boolean }) {
  return <Panel report={report} sample={sample} />;
}

function savedAmount(): number {
  if (typeof window === "undefined") return AMOUNT_PRESETS[0];
  try {
    const n = Number(localStorage.getItem(AMOUNT_KEY));
    return checkBuyAmount(n) === null ? n : AMOUNT_PRESETS[0];
  } catch {
    return AMOUNT_PRESETS[0];
  }
}

function Panel({ report, sample }: { report: EvidenceReport; sample: boolean }) {
  const symbol = report.token?.symbol ?? "token";
  const gate = buyGate(report);
  // The last amount used, so a repeat buyer doesn't pick it again. The panel only
  // renders in the browser (live reports load client-side), so storage is safe here.
  const [sol, setSol] = useState<number>(savedAmount);
  const [custom, setCustom] = useState("");
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [ack, setAck] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [connecting, setConnecting] = useState(false);
  const [pendingBuy, setPendingBuy] = useState(false);
  const [options, setOptions] = useState<BuyOptions>(DEFAULT_BUY_OPTIONS);
  const [account] = useSelectedWalletAccount();
  const { lead } = useSession();

  // "Buy" and "Copy" links open the report at #buy. The report loads after the
  // page, so the browser's own jump fires too early; scroll once the panel exists.
  useEffect(() => {
    if (window.location.hash === "#buy") document.getElementById("buy")?.scrollIntoView({ block: "start" });
  }, []);

  // Signed in: start on the default amount if one is set, and buy with the
  // account's slippage and priority.
  useEffect(() => {
    if (!lead) return;
    let live = true;
    fetch("/api/account")
      .then((r) => r.json() as Promise<{ account?: { settings?: { defaultBuySol?: number | null; slippageBps?: number | null; priority?: string } } | null }>)
      .then((b) => {
        const s = b.account?.settings;
        if (!live || !s) return;
        if (typeof s.defaultBuySol === "number" && checkBuyAmount(s.defaultBuySol) === null) setSol(s.defaultBuySol);
        setOptions({ slippageBps: typeof s.slippageBps === "number" ? s.slippageBps : null, priority: isPriority(s.priority) ? s.priority : DEFAULT_BUY_OPTIONS.priority });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [lead]);

  // A confirmed buy goes into the account's history; the server re-checks it on-chain.
  useEffect(() => {
    if (status.kind !== "done" || !lead) return;
    void fetch("/api/account/buys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signature: status.signature, mint: report.mint, sol, outAmount: status.amount, symbol: report.token?.symbol ?? null }),
    }).catch(() => {});
    // Record each confirmed buy once, when it lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // A live quote for the chosen amount, refreshed while the panel is open.
  useEffect(() => {
    if (sample || gate.blocked || checkBuyAmount(sol)) return;
    let live = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/swap/quote?mint=${report.mint}&sol=${sol}${options.slippageBps === null ? "" : `&slippage=${options.slippageBps}`}`);
        const body = (await res.json()) as { quote?: SwapQuote; error?: string };
        if (!live) return;
        if (body.quote) {
          setQuote(body.quote);
          setQuoteError("");
        } else if (res.status < 500) setQuoteError(body.error ?? "No price right now.");
        // A failed refresh keeps the last good quote; the build step re-quotes anyway.
        else setQuoteError((prev) => prev);
      } catch {
        // Offline for a moment: keep showing the last quote.
      }
    };
    const first = setTimeout(load, 300);
    const timer = setInterval(load, QUOTE_REFRESH_MS);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [report.mint, sol, sample, gate.blocked, options.slippageBps]);

  function pick(n: number) {
    setSol(n);
    setCustom("");
    setQuote(null);
    try {
      localStorage.setItem(AMOUNT_KEY, String(n));
    } catch {
      // The amount just won't be remembered.
    }
  }

  const amountError = custom ? checkBuyAmount(Number(custom)) : null;
  const busy = status.kind === "preparing" || status.kind === "wallet" || status.kind === "sending";
  const ready = !sample && !gate.blocked && !!quote && !quoteError && (gate.acknowledge.length === 0 || ack) && !busy;

  if (sample) {
    return (
      <Shell symbol={symbol}>
        <p className="body m-0 text-muted">Buying is off on the sample report. Check a real token to buy it here.</p>
      </Shell>
    );
  }

  if (gate.blocked) {
    return (
      <Shell symbol={symbol}>
        <p className="ck-level ck-level-against max-w-full self-start whitespace-normal">
          <Icon name="lock" size={16} />
          {gate.blocked}
        </p>
      </Shell>
    );
  }

  return (
    <Shell symbol={symbol}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Amount to spend">
        {AMOUNT_PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={!custom && sol === n}
            className={`su-btn su-btn-md ${!custom && sol === n ? "su-btn-primary" : "su-btn-secondary"}`}
            onClick={() => pick(n)}
            disabled={busy}
          >
            {n} SOL
          </button>
        ))}
        <label className="flex items-center gap-2">
          <span className="sr-only">Custom amount in SOL</span>
          <input
            className="su-input h-11 w-[110px] font-mono"
            inputMode="decimal"
            placeholder="Other"
            value={custom}
            disabled={busy}
            aria-invalid={!!amountError}
            onChange={(e) => {
              const v = e.target.value.replace(",", ".");
              setCustom(v);
              const n = Number(v);
              if (v && checkBuyAmount(n) === null) {
                setSol(n);
                setQuote(null);
              }
            }}
          />
          <span className="label text-muted">SOL</span>
        </label>
      </div>
      {amountError && <p className="ck-help m-0 text-ev-against">{amountError}</p>}

      <div className="label m-0 flex flex-col gap-1" aria-live="polite">
        {quoteError ? (
          <span className="text-ev-against">{quoteError}</span>
        ) : quote ? (
          <>
            <span>
              You get about <strong>{compact(quote.outAmount)}</strong> {symbol}
              {quote.usdValue !== null && <span className="text-muted"> · ${quote.usdValue.toFixed(2)}</span>}
            </span>
            <span className="text-muted">
              At least {compact(quote.minOut)} · price impact{" "}
              <span className={quote.priceImpactPct >= HIGH_IMPACT_PCT ? "font-bold text-ev-against" : undefined}>
                {quote.priceImpactPct < 0.01 ? "<0.01" : quote.priceImpactPct.toFixed(2)}%
              </span>{" "}
              · slippage {options.slippageBps === null ? "auto" : `${options.slippageBps / 100}%`} · via {quote.route.join(" → ") || "Jupiter"}
              {quote.feeBps > 0 && ` · includes a ${quote.feeBps / 100}% fee`}
            </span>
            {quote.priceImpactPct >= HIGH_IMPACT_PCT && (
              <span className="text-ev-against">High price impact: liquidity is thin, so this buy moves the price against you. A smaller amount costs less.</span>
            )}
          </>
        ) : (
          <span className="text-muted">Getting a live price…</span>
        )}
      </div>

      {gate.acknowledge.length > 0 && (
        <label className="flex items-start gap-3 rounded-[var(--radius-sm)] bg-ev-against-soft p-3">
          <input type="checkbox" className="su-checkbox mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={busy} />
          <span className="body text-ink">
            I understand the risks: {gate.acknowledge.join("; ").replace(/\.$/, "")}.
          </span>
        </label>
      )}

      {/* The wallet explanation sits right above the button, so no separate dialog is needed. */}
      <p className="ck-help m-0">
        {account ? "Your wallet" : "Your wallet will connect, then it"} will ask you to approve swapping {sol} SOL for about {quote ? compact(quote.outAmount) : "…"} {symbol}. {" "}
        Lithos never holds your funds.
      </p>

      {account ? (
        <BuyButton
          account={account}
          mint={report.mint}
          sol={sol}
          options={options}
          symbol={symbol}
          ready={ready}
          autoStart={pendingBuy}
          onStarted={() => setPendingBuy(false)}
          status={status}
          setStatus={setStatus}
        />
      ) : (
        <button type="button" className="su-btn su-btn-primary su-btn-lg su-btn-block" disabled={!ready} onClick={() => setConnecting(true)}>
          <Icon name="wallet" size={18} />
          Buy {symbol}
        </button>
      )}

      <StatusLine status={status} symbol={symbol} />

      {connecting && (
        <ConnectDialog
          purpose="holder"
          start="choose"
          onClose={() => setConnecting(false)}
          onConnected={() => {
            setConnecting(false);
            // Carry straight on to the swap: the click on Buy already said what to do.
            setPendingBuy(true);
          }}
        />
      )}
    </Shell>
  );
}

function Shell({ symbol, children }: { symbol: string; children: React.ReactNode }) {
  return (
    <section id="buy" aria-labelledby="ck-buy" className="su-card min-w-0 scroll-mt-[88px] gap-4 p-[clamp(20px,3vw,28px)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ck-buy" className="heading-2 m-0">
          Buy {symbol}
        </h2>
        <p className="ck-datanote">Swaps by Jupiter · Not financial advice</p>
      </div>
      {children}
    </section>
  );
}

function BuyButton({
  account,
  mint,
  sol,
  options,
  symbol,
  ready,
  autoStart,
  onStarted,
  status,
  setStatus,
}: {
  account: UiWalletAccount;
  mint: string;
  sol: number;
  options: BuyOptions;
  symbol: string;
  ready: boolean;
  autoStart: boolean;
  onStarted: () => void;
  status: Status;
  setStatus: (s: Status) => void;
}) {
  const signAndSend = useSignAndSendTransaction(account, "solana:mainnet");
  const started = useRef(false);

  async function buy() {
    setStatus({ kind: "preparing" });
    try {
      const res = await fetch("/api/swap/build", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mint, sol, user: account.address, ...options }),
      });
      const body = (await res.json()) as { transaction?: string; quote?: SwapQuote; error?: string };
      if (!res.ok || !body.transaction) throw new Error(body.error ?? "We couldn’t prepare the swap.");
      setStatus({ kind: "wallet" });
      const { signature } = await signAndSend({ transaction: getBase64Encoder().encode(body.transaction) as Uint8Array });
      const sig = getBase58Decoder().decode(signature);
      setStatus({ kind: "sending", signature: sig });
      setStatus(await waitForConfirmation(sig, body.quote?.outAmount ?? 0));
    } catch (e) {
      setStatus({ kind: "failed", message: isUserRejection(e) ? "Cancelled. Nothing was sent." : e instanceof Error ? e.message : "The swap didn’t go through." });
    }
  }

  // Coming back from connecting a wallet: start the buy the user already asked for.
  useEffect(() => {
    if (autoStart && ready && !started.current) {
      started.current = true;
      onStarted();
      void buy();
    }
    // buy() reads only stable props; re-running on its identity would double-send.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, ready]);

  const label =
    status.kind === "preparing" ? "Preparing swap…" : status.kind === "wallet" ? "Approve in your wallet…" : status.kind === "sending" ? "Confirming on Solana…" : `Buy ${symbol}`;

  return (
    <button type="button" className="su-btn su-btn-primary su-btn-lg su-btn-block" disabled={!ready} onClick={buy}>
      {status.kind === "preparing" || status.kind === "wallet" || status.kind === "sending" ? <Icon name="loader-circle" size={18} className="ck-spin" /> : <Icon name="wallet" size={18} />}
      {label}
    </button>
  );
}

async function waitForConfirmation(signature: string, amount: number): Promise<Status> {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const { status } = (await (await fetch(`/api/swap/status?sig=${signature}`)).json()) as { status: string };
      if (status === "confirmed") return { kind: "done", signature, amount };
      if (status === "failed") return { kind: "failed", signature, message: "The swap failed on-chain. Your SOL wasn’t spent, apart from the network fee." };
    } catch {
      // Keep waiting; the next check may succeed.
    }
  }
  return { kind: "failed", signature, message: "Still not confirmed after a minute. Check the transaction in your block explorer." };
}

function StatusLine({ status, symbol }: { status: Status; symbol: string }) {
  const link = (sig: string) => (
    <ExplorerLink className="su-link" href={solscanUrl("tx", sig)} label="View on Solscan" />
  );
  if (status.kind === "done")
    return (
      <p className="body m-0 flex flex-wrap items-center gap-x-2 text-ev-strong" role="status">
        <Icon name="circle-check" size={18} />
        Bought about {compact(status.amount)} {symbol}. {link(status.signature)}
      </p>
    );
  if (status.kind === "failed")
    return (
      <p className="body m-0 text-ev-against" role="alert">
        {status.message} {status.signature && link(status.signature)}
      </p>
    );
  return null;
}
