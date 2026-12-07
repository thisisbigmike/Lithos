"use client";

import { isAddress } from "@solana/kit";
import Link from "next/link";
import { useState } from "react";
import type { EvidenceReport } from "@/lib/evidence";
import { LEVEL_ORDER } from "@/lib/levels";
import { Icon } from "../icon";
import { LevelChip } from "../level";
import { useToast } from "../toast";
import { VerdictBadge } from "../verdict";

// Start a takeover kit without leaving the Kits tab: paste a token, see whether
// the developer looks gone, then start the kit here. The new kit shows up in the
// list straight away; its setup continues in the kit wizard.

type State =
  | { kind: "idle" }
  | { kind: "checking"; mint: string }
  | { kind: "checked"; report: EvidenceReport }
  | { kind: "starting"; report: EvidenceReport }
  | { kind: "error"; message: string };

export function StartKit({ onStarted, autoFocus = false }: { onStarted: (mint: string) => void; autoFocus?: boolean }) {
  const toast = useToast();
  const [value, setValue] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function check(raw: string) {
    const mint = raw.trim();
    if (!isAddress(mint)) return setState({ kind: "error", message: "That doesn’t look like a Solana token address." });
    setState({ kind: "checking", mint });
    try {
      const res = await fetch(`/api/report/${mint}`);
      const body = (await res.json()) as EvidenceReport & { error?: string };
      if (!res.ok || !body.token) throw new Error(body.error ?? "We couldn’t read this token. Check the address and try again.");
      setState({ kind: "checked", report: body });
    } catch (e) {
      setState({ kind: "error", message: (e as Error).message });
    }
  }

  async function start(report: EvidenceReport) {
    setState({ kind: "starting", report });
    try {
      const res = await fetch("/api/kits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mint: report.mint }) });
      const body = (await res.json()) as { kit?: { id: string }; error?: string };
      if (!res.ok || !body.kit) throw new Error(body.error ?? "We couldn’t start the kit.");
      toast({ title: "Kit started", message: `Your takeover kit for ${report.token?.symbol ?? "this token"} is in your list. Continue its setup from there.` });
      setValue("");
      setState({ kind: "idle" });
      onStarted(report.mint);
    } catch (e) {
      setState({ kind: "error", message: (e as Error).message });
    }
  }

  const busy = state.kind === "checking" || state.kind === "starting";
  const report = state.kind === "checked" || state.kind === "starting" ? state.report : null;
  const devLeft = report?.verdict === "strong" || report?.verdict === "supports";
  const signals = report ? [...report.signals].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level)).slice(0, 4) : [];

  return (
    <section aria-labelledby="start-kit" className="su-card min-w-0 gap-4 p-[clamp(16px,2vw,24px)]">
      <div className="flex flex-col gap-0.5">
        <h3 id="start-kit" className="title m-0">
          Start a takeover kit
        </h3>
        <p className="label m-0 text-muted">Paste the token’s address. We check whether the developer has left before you start.</p>
      </div>
      <form
        className="flex flex-wrap gap-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void check(value);
        }}
      >
        <input
          className="su-input h-11 min-w-0 flex-[1_1_260px] font-mono"
          placeholder="Paste a Solana token address"
          aria-label="Token address"
          value={value}
          disabled={busy}
          autoFocus={autoFocus}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setValue(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text").trim();
            if (isAddress(pasted)) {
              setValue(pasted);
              void check(pasted);
            }
          }}
        />
        <button type="submit" className="su-btn su-btn-primary su-btn-md h-11" disabled={busy || !value.trim()}>
          {state.kind === "checking" ? <Icon name="loader-circle" size={18} className="ck-spin" /> : <Icon name="search" size={18} />}
          {state.kind === "checking" ? "Checking…" : "Check"}
        </button>
      </form>

      {state.kind === "checking" && <p className="label m-0 text-muted">Reading the developer wallet, its sales and its last activity. This takes 5 to 10 seconds.</p>}
      {state.kind === "error" && (
        <p className="body m-0 flex items-center gap-2 text-ev-against" role="alert">
          <Icon name="triangle-alert" size={18} />
          {state.message}
        </p>
      )}

      {report && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="title m-0">
              {report.token?.name ?? "Token"}
              {report.token?.symbol && <span className="text-muted"> ({report.token.symbol})</span>}
            </p>
            <VerdictBadge verdict={report.verdict} />
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {signals.map((s) => (
              <li key={s.title} className="flex min-w-0 items-start gap-2">
                <LevelChip level={s.level} iconOnly />
                <span className="body min-w-0">{s.title}</span>
              </li>
            ))}
          </ul>
          {!devLeft && <p className="ck-help m-0 text-ev-against">The developer doesn’t look gone yet. Listing sites may turn a takeover request down; you can still start a kit and collect evidence.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`su-btn su-btn-md ${devLeft ? "su-btn-primary" : "su-btn-secondary"}`} disabled={state.kind === "starting"} onClick={() => start(report)}>
              {state.kind === "starting" ? <Icon name="loader-circle" size={18} className="ck-spin" /> : <Icon name="plus" size={18} />}
              {state.kind === "starting" ? "Starting kit…" : devLeft ? "Start takeover kit" : "Start anyway"}
            </button>
            <Link href={`/report/${report.mint}`} className="su-btn su-btn-ghost su-btn-md no-underline">
              Full report
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
