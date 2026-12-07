import type { SupportTotals } from "@/lib/kits/model";
import { plural } from "@/lib/format";

// Share of supply whose holders signed support. The bar is capped at 100% width.
export function SupportMeter({ totals, symbol }: { totals: SupportTotals; symbol: string }) {
  const pct = totals.pct ?? 0;
  const label = totals.pct === null ? `${plural(totals.signers, "holder")} signed support` : `${pct}% of ${symbol} supply supports this takeover`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="label m-0">{label}</p>
        <p className="caption m-0 text-muted">{plural(totals.signers, "signature")}</p>
      </div>
      <div
        className="ck-meter"
        role="meter"
        aria-label="Share of supply supporting this takeover"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={label}
      >
        <div className="ck-meter-fill" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}
