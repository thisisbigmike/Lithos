import Link from "next/link";
import { batchParam } from "@/lib/scan";
import { Icon } from "./icon";

// Above a report opened from a batch: where it sits in the list, and links to
// flip to the next or previous token without going back.
export function BatchNav({ mint, batch }: { mint: string; batch: string[] }) {
  const i = batch.indexOf(mint);
  if (i < 0 || batch.length < 2) return null;
  const param = batchParam(batch);
  const href = (m: string) => `/report/${m}?batch=${param}`;
  const prev = batch[i - 1];
  const next = batch[i + 1];
  return (
    <nav aria-label="Tokens in this check" className="mx-auto box-border flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-[clamp(16px,4vw,48px)] pt-6">
      <Link href={`/scan?m=${param}`} className="su-btn su-btn-ghost su-btn-sm">
        <Icon name="arrow-right" size={16} className="rotate-180" />
        All results
      </Link>
      <div className="flex items-center gap-2">
        {prev ? (
          <Link href={href(prev)} className="su-btn su-btn-secondary su-btn-sm" aria-label="Previous token">
            <Icon name="chevron-right" size={16} className="rotate-180" />
          </Link>
        ) : null}
        <span className="label px-1">
          {i + 1} of {batch.length}
        </span>
        {next ? (
          <Link href={href(next)} className="su-btn su-btn-secondary su-btn-sm" aria-label="Next token">
            <Icon name="chevron-right" size={16} />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
