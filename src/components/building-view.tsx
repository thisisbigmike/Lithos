import type { BuildStep } from "@/lib/evidence";
import { shortAddress } from "@/lib/format";
import { Icon } from "./icon";
import { ProgressList, type ProgressState } from "./progress-list";

export const STEP_LABELS: Record<BuildStep, string> = {
  token: "Reading token info",
  market: "Comparing prices, liquidity and supply across sources",
  developer: "Finding the developer wallet",
  history: "Checking the developer’s sales and transfers",
  activity: "Looking for recent developer activity",
  control: "Checking who controls the token",
  snapshot: "Taking the holder snapshot",
};

export function BuildingView({ mint, states }: { mint?: string; states: Record<BuildStep, ProgressState> }) {
  return (
    <section className="mx-auto box-border flex max-w-[720px] flex-col gap-6 px-[clamp(16px,4vw,48px)] py-[clamp(40px,8vw,96px)]">
      {mint && <span className="ck-addr self-start">{shortAddress(mint)}</span>}
      <div className="flex flex-col gap-2">
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1]">Checking this token</h1>
        <p className="body m-0 text-muted">We compare CoinGecko, its pools and the chain. This usually takes 5 to 10 seconds.</p>
      </div>
      <ProgressList steps={(Object.keys(STEP_LABELS) as BuildStep[]).map((s) => ({ label: STEP_LABELS[s], state: states[s] }))} />
      <div className="su-card flex-row items-start gap-3 px-6 py-4">
        <Icon name="info" className="mt-0.5 shrink-0" />
        <p className="body m-0 text-muted">
          Screeners pick different pools, supplies and holder counts, so their numbers rarely match. This report shows each source’s value and flags where they
          disagree.
        </p>
      </div>
    </section>
  );
}

export const ALL_PENDING: Record<BuildStep, ProgressState> = {
  token: "pending",
  developer: "pending",
  market: "pending",
  history: "pending",
  activity: "pending",
  control: "pending",
  snapshot: "pending",
};
