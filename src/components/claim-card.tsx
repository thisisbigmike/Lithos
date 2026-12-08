import Link from "next/link";
import { txExplorerUrl } from "@/lib/chain";
import { formatDate } from "@/lib/format";
import type { Claim } from "@/lib/kits/claims";
import { linkUrl, type OfficialLinks } from "@/lib/kits/model";
import { LEVEL_ORDER } from "@/lib/levels";
import { AddressChip } from "./address-chip";
import { ExplorerLink } from "./explorer-link";
import { Icon, type IconName } from "./icon";
import { LevelChip } from "./level";
import { SupportMeter } from "./support-meter";
import { VerdictBadge } from "./verdict";

const LINK_ROWS: { key: keyof OfficialLinks; label: string; icon: IconName }[] = [
  { key: "x", label: "X", icon: "link" },
  { key: "telegram", label: "Telegram", icon: "link" },
  { key: "website", label: "Website", icon: "link" },
  { key: "discord", label: "Discord", icon: "link" },
];

function display(key: keyof OfficialLinks, value: string): string {
  if (key === "x") return `@${value}`;
  if (key === "telegram") return `t.me/${value}`;
  return value.replace(/^https:\/\//, "").replace(/\/$/, "");
}

// One community's claim: who leads it, its links, its evidence and its support.
export function ClaimCard({ claim, compact = false }: { claim: Claim; compact?: boolean }) {
  const { kit, totals, supportOpen } = claim;
  const symbol = kit.report.token?.symbol ?? "the token";
  const signals = [...kit.report.signals].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level)).slice(0, compact ? 2 : 3);
  const links = LINK_ROWS.filter((r) => kit.links[r.key]);

  return (
    <article className="su-card min-w-0 gap-5 p-[clamp(20px,4vw,32px)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="label text-muted">Led by</span>
        <AddressChip address={kit.lead} name="lead wallet" explorer="account" />
        <span className="label text-muted">· Claimed {formatDate(kit.recordedAt ?? kit.updatedAt)}</span>
      </div>

      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {kit.anchorSignature && (
          <li>
            <ExplorerLink href={txExplorerUrl(kit.anchorSignature)} className="ck-level ck-level-strong max-w-full no-underline">
              <Icon name="shield-check" size={16} />
              Recorded on Solana
            </ExplorerLink>
          </li>
        )}
        <li>
          <VerdictBadge verdict={kit.report.verdict} />
        </li>
      </ul>

      <div className="flex flex-col gap-2">
        <h3 className="caption m-0 text-muted">Official links</h3>
        <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
          {links.map((r) => (
            <li key={r.key} className="min-w-0">
              <a
                href={linkUrl(r.key, kit.links[r.key]!)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-line bg-surface px-4 py-2 no-underline hover:border-ink"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="caption text-muted">{r.label}</span>
                  <span className="label truncate">{display(r.key, kit.links[r.key]!)}</span>
                </span>
                <Icon name="external-link" size={16} />
              </a>
            </li>
          ))}
        </ul>
      </div>

      {!compact && kit.description && <p className="body m-0">{kit.description}</p>}

      <div className="flex flex-col gap-3">
        <h3 className="caption m-0 text-muted">Why the community took over</h3>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {signals.map((s) => (
            <li key={s.title} className="flex items-center gap-3">
              <LevelChip level={s.level} iconOnly />
              <span className="body">{s.title}</span>
            </li>
          ))}
        </ul>
        <Link href={`/report/${kit.mint}`} className="su-link label self-start">
          Read the full token report
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius-md)] bg-surface p-4">
        <SupportMeter totals={totals} symbol={symbol} />
        {supportOpen ? (
          <Link href={`/t/${kit.mint}/support?kit=${kit.id}`} className="su-btn su-btn-primary su-btn-md self-start">
            Hold {symbol}? Add your support
          </Link>
        ) : (
          <p className="ck-help">Holder support can’t be counted for this claim because it has no holder snapshot.</p>
        )}
      </div>
    </article>
  );
}
