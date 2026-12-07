import { isAddress } from "@solana/kit";
import Link from "next/link";
import { Suspense } from "react";
import { AddressChip } from "@/components/address-chip";
import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icon";
import { SupportFlow } from "@/components/support-flow";
import { SupportMeter } from "@/components/support-meter";
import { formatDate } from "@/lib/format";
import { claimsFor } from "@/lib/kits/claims";

export const metadata = { title: "Support the takeover" };

const CONTAINER = "mx-auto box-border flex max-w-[720px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-8";

export default function SupportPage(props: PageProps<"/t/[mint]/support">) {
  return (
    <Suspense
      fallback={
        <div className={CONTAINER}>
          <p className="body m-0 flex items-center gap-3 text-muted">
            <Icon name="loader-circle" className="ck-spin" />
            Loading…
          </p>
        </div>
      }
    >
      <SupportRoute params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function SupportRoute({ params, searchParams }: Pick<PageProps<"/t/[mint]/support">, "params" | "searchParams">) {
  const { mint } = await params;
  const kitParam = (await searchParams).kit;
  const kitId = typeof kitParam === "string" ? kitParam : null;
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
          title="There’s no recorded takeover to support yet"
          text="Holders can sign support once a takeover team records its kit on Solana."
          action={
            <Link href={`/report/${mint}`} className="su-btn su-btn-secondary su-btn-md">
              See the evidence report
            </Link>
          }
        />
      </div>
    );
  }

  const claim = claims.find((c) => c.kit.id === kitId) ?? (claims.length === 1 ? claims[0] : null);
  if (!claim) {
    const symbol = claims[0].kit.report.token?.symbol ?? "this token";
    return (
      <div className={CONTAINER}>
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1]">Which takeover do you support?</h1>
        <p className="body m-0 text-muted">
          {claims.length} groups claim {symbol}. Compare them on the{" "}
          <Link href={`/t/${mint}`} className="su-link">
            official links page
          </Link>
          , then choose one. We don’t pick a side.
        </p>
        {claims.map((c) => (
          <div key={c.kit.id} className="su-card gap-3">
            <div className="label flex flex-wrap items-center gap-2 text-muted">
              Led by <AddressChip address={c.kit.lead} name="lead wallet" explorer="account" /> · Claimed {formatDate(c.kit.recordedAt ?? c.kit.updatedAt)}
            </div>
            <SupportMeter totals={c.totals} symbol={symbol} />
            {c.supportOpen ? (
              <Link href={`/t/${mint}/support?kit=${c.kit.id}`} className="su-btn su-btn-primary su-btn-md self-start">
                Support this claim
              </Link>
            ) : (
              <p className="ck-help">Holder support can’t be counted for this claim because it has no holder snapshot.</p>
            )}
          </div>
        ))}
      </div>
    );
  }

  return <SupportFlow kit={claim.kit} initialTotals={claim.totals} open={claim.supportOpen} />;
}
