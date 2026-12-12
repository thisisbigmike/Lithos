import { Suspense } from "react";
import { BatchScan } from "@/components/batch-scan";
import { readBatch } from "@/lib/scan";

export const metadata = { title: "Check several tokens" };

export default function ScanPage(props: PageProps<"/scan">) {
  return (
    <div className="mx-auto box-border flex max-w-[960px] flex-col gap-6 px-[clamp(16px,4vw,48px)] pt-[clamp(32px,6vw,72px)]">
      <header className="flex max-w-[640px] flex-col gap-3">
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1]">Check several tokens at once</h1>
        <p className="body m-0 text-muted">Paste a list of contract addresses. Each one gets the same checks as a single report, with one line to show which need a closer look.</p>
      </header>
      <Suspense>
        <Scan searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Scan({ searchParams }: { searchParams: PageProps<"/scan">["searchParams"] }) {
  const { m } = await searchParams;
  return <BatchScan initial={readBatch(m)} />;
}
