"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { BuildStep, EvidenceReport, StepState } from "@/lib/evidence";
import { ALL_PENDING, BuildingView } from "./building-view";
import { EmptyState } from "./empty-state";
import { ReportView } from "./report-view";

type StreamEvent =
  | { type: "step"; step: BuildStep; state: StepState }
  | { type: "report"; report: EvidenceReport }
  | { type: "error"; message: string };

type Failure = "busy" | "failed";

// Streams build progress from /api/report/{mint}?stream=1, then shows the report.
export function ReportLoader({ mint }: { mint: string }) {
  const [attempt, setAttempt] = useState(0);
  const [states, setStates] = useState(ALL_PENDING);
  const [report, setReport] = useState<EvidenceReport | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const handle = (e: StreamEvent) => {
      if (e.type === "step") setStates((s) => ({ ...s, [e.step]: e.state }));
      else if (e.type === "report") setReport(e.report);
      else setFailure("failed");
    };
    (async () => {
      const res = await fetch(`/api/report/${mint}?stream=1`, { signal: ctrl.signal });
      if (!res.ok || !res.body) {
        setFailure(res.status === 429 ? "busy" : "failed");
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let nl;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (line) handle(JSON.parse(line) as StreamEvent);
        }
      }
    })().catch(() => {
      if (!ctrl.signal.aborted) setFailure("failed");
    });
    return () => ctrl.abort();
  }, [mint, attempt]);

  function retry() {
    setStates(ALL_PENDING);
    setReport(null);
    setFailure(null);
    setAttempt((a) => a + 1);
  }

  const retryButton = (
    <button type="button" className="su-btn su-btn-secondary su-btn-md" onClick={retry}>
      Try again
    </button>
  );

  if (failure) {
    return (
      <div className="mx-auto max-w-[720px] px-[clamp(16px,4vw,48px)] py-16">
        {failure === "busy" ? (
          <EmptyState icon="clock" title="Too many checks right now" text="Try again in about a minute." action={retryButton} />
        ) : (
          <EmptyState icon="circle-x" title="We couldn’t build this report" text="Something went wrong while reading the blockchain. Try again in a minute." action={retryButton} />
        )}
      </div>
    );
  }

  if (!report) return <BuildingView mint={mint} states={states} />;

  // Without token info there's nothing to judge: treat it as not found.
  if (!report.token) {
    const busy = report.errors.some((e) => e.section === "token" && e.message.includes("429"));
    return (
      <div className="mx-auto max-w-[720px] px-[clamp(16px,4vw,48px)] py-16">
        {busy ? (
          <EmptyState icon="clock" title="Too many checks right now" text="Try again in about a minute." action={retryButton} />
        ) : (
          <EmptyState
            icon="search"
            title="We couldn’t find this token"
            text="It may be brand new or not traded yet. Check the address and try again in a few minutes."
            action={
              <Link href="/" className="su-btn su-btn-secondary su-btn-md">
                Check another token
              </Link>
            }
          />
        )}
      </div>
    );
  }

  return <ReportView report={report} onRetry={retry} />;
}
