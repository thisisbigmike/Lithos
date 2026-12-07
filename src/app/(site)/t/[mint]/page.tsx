import { isAddress } from "@solana/kit";
import Link from "next/link";
import { Suspense } from "react";
import { AddressChip } from "@/components/address-chip";
import { ClaimCard } from "@/components/claim-card";
import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icon";
import { ShareButtons } from "@/components/share-buttons";
import { formatDate } from "@/lib/format";
import { claimsFor } from "@/lib/kits/claims";

export const metadata = { title: "Official links" };

const CONTAINER = "mx-auto box-border flex max-w-[1200px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-8";

export default function OfficialLinksPage(props: PageProps<"/t/[mint]">) {
  return (
    <Suspense
      fallback={
        <div className={CONTAINER}>
          <p className="body m-0 flex items-center gap-3 text-muted">
            <Icon name="loader-circle" className="ck-spin" />
            Loading official links…
          </p>
        </div>
      }
    >
      <Claims params={props.params} />
    </Suspense>
  );
}

async function Claims({ params }: { params: PageProps<"/t/[mint]">["params"] }) {
  const { mint } = await params;
  if (!isAddress(mint)) {
    return (
      <div className={CONTAINER}>
        <EmptyState icon="triangle-alert" title="That doesn’t look like a Solana token address" text="Check the link and try again." />
      </div>
    );
  }

  const claims = await claimsFor(mint);
  if (claims.length === 0) {
    return (
      <div className={CONTAINER}>
        <EmptyState
          icon="users"
          title="No community has claimed this token yet"
          text="When a takeover team records its kit on Solana, its official links show up here."
          action={
            <div className="flex flex-wrap gap-2">
              <Link href={`/report/${mint}`} className="su-btn su-btn-secondary su-btn-md">
                See the evidence report
              </Link>
              <Link href={`/kit/new?token=${mint}`} className="su-btn su-btn-primary su-btn-md">
                Start a takeover kit
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const first = claims[0];
  const token = first.kit.report.token;
  const symbol = token?.symbol ?? token?.name ?? "this token";
  const rival = claims.length > 1;
  const shareText = rival
    ? `${claims.length} groups claim $${symbol}. Compare their on-chain evidence and holder support on Lithos.`
    : `Official links for $${symbol}${first.totals.pct !== null ? `, backed by ${first.totals.pct}% of supply` : ""}. Checked on-chain by Lithos.`;

  return (
    <div className={CONTAINER}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="caption m-0 text-muted">Official links</p>
          <h1 className="heading-1 m-0 text-[clamp(24px,4vw+12px,48px)] leading-[1.05] text-balance">Official links for ${symbol}</h1>
          <div className="label flex flex-wrap items-center gap-2 text-muted">
            {token?.name && <span>{token.name}</span>}
            <AddressChip address={mint} name="token address" explorer="token" />
            {!rival && <span>· Claimed by the community on {formatDate(first.kit.recordedAt ?? first.kit.updatedAt)}</span>}
          </div>
        </div>
        <ShareButtons path={`/t/${mint}`} text={shareText} />
      </header>

      <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-ev-against-soft px-5 py-4" role="note">
        <Icon name="triangle-alert" className="mt-0.5 shrink-0 text-ev-against" />
        <p className="body m-0">
          These are the only links this community has claimed. Accounts with similar names are not official. Nobody from the team will DM you first or ask for your
          seed phrase.
        </p>
      </div>

      {rival && (
        <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-ev-check-soft px-5 py-4" role="note">
          <Icon name="circle-help" className="mt-0.5 shrink-0" />
          <p className="body m-0">
            {claims.length === 2 ? "Two groups" : `${claims.length} groups`} claim this token. We show every claim with its evidence and support. We don’t pick a side.
          </p>
        </div>
      )}

      <div className={`grid items-start gap-4 ${rival ? "lg:grid-cols-2" : ""}`}>
        {claims.map((c) => (
          <ClaimCard key={c.kit.id} claim={c} compact={rival} />
        ))}
      </div>
      <p className="ck-datanote">Data by CoinGecko API · Recorded on Solana</p>
    </div>
  );
}
