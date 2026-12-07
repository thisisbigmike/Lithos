"use client";

import { isAddress } from "@solana/kit";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Kit } from "@/lib/kits/model";
import { linksDone, resumeStep } from "@/lib/kits/progress";
import { AddressChip } from "../address-chip";
import { AddressForm } from "../address-form";
import { EmptyState } from "../empty-state";
import { Icon } from "../icon";
import { Stepper } from "../stepper";
import { useSession } from "../wallet/wallet-providers";
import { StepConnect, StepEvidence, StepLinks, StepPack, StepRecord, StepSupport } from "./steps";

const STEPS = ["Connect", "Links", "Evidence", "Support", "Record", "Pack"];

// The furthest step the lead can open: later steps need the earlier ones done.
function maxStep(lead: string | null, kit: Kit | null): number {
  if (!lead || !kit) return 1;
  if (kit.status === "recorded") return 6;
  return linksDone(kit) ? 5 : 2;
}

type KitLoad = { state: "idle" | "loading" | "ready" } | { state: "error"; message: string };

export function KitWizard() {
  const params = useSearchParams();
  const router = useRouter();
  const mint = params.get("token") ?? "";
  const requested = Number(params.get("step"));
  const { lead, loading: sessionLoading } = useSession();
  const [kit, setKit] = useState<Kit | null>(null);
  const [load, setLoad] = useState<KitLoad>({ state: "idle" });
  const validMint = isAddress(mint);

  // Once a lead is signed in, open their kit for this token, starting one if needed.
  useEffect(() => {
    if (!lead || !validMint) return;
    let live = true;
    (async () => {
      setLoad({ state: "loading" });
      const found = (await (await fetch(`/api/kits?mint=${mint}`)).json()) as { kit?: Kit | null };
      let next = found.kit ?? null;
      if (!next) {
        const res = await fetch("/api/kits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mint }) });
        const body = (await res.json()) as { kit?: Kit; error?: string };
        if (!res.ok || !body.kit) throw new Error(body.error ?? "We couldn’t start your kit.");
        next = body.kit;
      }
      if (live) {
        setKit(next);
        setLoad({ state: "ready" });
      }
    })().catch((e: unknown) => {
      if (live) setLoad({ state: "error", message: e instanceof Error ? e.message : "We couldn’t load your kit." });
    });
    return () => {
      live = false;
    };
  }, [lead, mint, validMint]);

  const goTo = useCallback((step: number) => router.push(`/kit/new?token=${mint}&step=${step}`), [router, mint]);

  if (!mint) {
    return (
      <Shell>
        <EmptyState icon="file-text" title="Start from your token’s evidence report" text="Paste your token’s address to see the evidence. You can start the kit from the report." />
        <AddressForm />
      </Shell>
    );
  }
  if (!validMint) {
    return (
      <Shell>
        <EmptyState icon="triangle-alert" title="That doesn’t look like a Solana token address" text="Start again from your token’s evidence report." />
        <AddressForm />
      </Shell>
    );
  }

  const activeKit = kit && lead && kit.lead === lead ? kit : null;
  const limit = maxStep(lead, activeKit);
  const fallback = !lead ? 1 : activeKit ? resumeStep(activeKit) : 2;
  const step = Math.min(requested >= 1 && requested <= 6 ? requested : fallback, limit);
  const token = activeKit?.report.token;

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="caption m-0 text-muted">Takeover kit{token?.name ? ` · ${token.name}${token.symbol ? ` (${token.symbol})` : ""}` : ""}</p>
        <AddressChip address={mint} name="token address" explorer="token" />
      </div>
      <Stepper steps={STEPS} current={step} onStep={goTo} />
      {sessionLoading || (lead && load.state !== "ready" && load.state !== "error") ? (
        <div className="flex items-center gap-3 py-8">
          <Icon name="loader-circle" className="ck-spin" />
          <p className="body m-0 text-muted">{lead ? "Opening your kit…" : "Checking your wallet…"}</p>
        </div>
      ) : load.state === "error" ? (
        <EmptyState
          icon="circle-x"
          title="We couldn’t open your kit"
          text={load.message}
          action={
            <button type="button" className="su-btn su-btn-secondary su-btn-md" onClick={() => window.location.reload()}>
              Try again
            </button>
          }
        />
      ) : step === 1 || !activeKit ? (
        <StepConnect onContinue={() => goTo(2)} />
      ) : step === 2 ? (
        <StepLinks
          kit={activeKit}
          onSaved={(k) => {
            setKit(k);
            goTo(3);
          }}
        />
      ) : step === 3 ? (
        <StepEvidence
          kit={activeKit}
          onKit={setKit}
          onSaved={(k) => {
            setKit(k);
            goTo(4);
          }}
        />
      ) : step === 4 ? (
        <StepSupport kit={activeKit} onContinue={() => goTo(5)} />
      ) : step === 5 ? (
        <StepRecord kit={activeKit} onKit={setKit} onContinue={() => goTo(6)} />
      ) : (
        <StepPack kit={activeKit} />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto box-border flex max-w-[880px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-8">{children}</div>;
}
