import { isAddress } from "@solana/kit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BatchNav } from "@/components/batch-nav";
import { ALL_PENDING, BuildingView } from "@/components/building-view";
import { EmptyState } from "@/components/empty-state";
import { ReportLoader } from "@/components/report-loader";
import { SAMPLE_HREF } from "@/lib/brand";
import { readBatch } from "@/lib/scan";

export const metadata = { title: "Token report" };

export default function ReportPage(props: PageProps<"/report/[mint]">) {
  return (
    <Suspense fallback={<BuildingView states={ALL_PENDING} />}>
      <ReportRoute params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ReportRoute({ params, searchParams }: { params: PageProps<"/report/[mint]">["params"]; searchParams: PageProps<"/report/[mint]">["searchParams"] }) {
  const { mint } = await params;
  const batch = readBatch((await searchParams).batch);
  // The old made-up sample now opens a real token's live report.
  if (mint === "sample") redirect(SAMPLE_HREF);
  if (!isAddress(mint)) {
    return (
      <div className="mx-auto max-w-[720px] px-[clamp(16px,4vw,48px)] py-16">
        <EmptyState
          icon="triangle-alert"
          title="That doesn’t look like a Solana token address"
          text="Token addresses are 32 to 44 letters and numbers. Copy it from Solscan, DEX Screener or your wallet."
          action={
            <Link href="/" className="su-btn su-btn-secondary su-btn-md">
              Try again
            </Link>
          }
        />
      </div>
    );
  }
  return (
    <>
      <BatchNav mint={mint} batch={batch} />
      <ReportLoader key={mint} mint={mint} />
    </>
  );
}
