import Link from "next/link";
import { paymentsEnabled } from "@/lib/payments/config";

export const metadata = { title: "Pricing" };

function Plan({ name, price, unit, note, items, action, featured }: { name: string; price: string; unit?: string; note?: string; items: string[]; action: React.ReactNode; featured?: boolean }) {
  return (
    <div className={`su-card gap-4 ${featured ? "border-2 border-brand" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="title m-0">{name}</p>
        {featured && <span className="su-chip su-chip-brand">Most teams</span>}
      </div>
      <p className="m-0 flex items-baseline gap-2">
        <span className="font-mono text-[clamp(30px,2vw+22px,40px)] leading-none font-medium">{price}</span>
        {unit && <span className="label text-muted">{unit}</span>}
      </p>
      {note && <p className="label m-0 text-ev-strong">{note}</p>}
      <ul className="body m-0 flex flex-1 flex-col gap-1.5 pl-5 text-muted">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {action}
    </div>
  );
}

function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="su-card gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="title m-0">{title}</p>
        <span className="su-chip su-chip-neutral">Coming soon</span>
      </div>
      <p className="body m-0 text-muted">{text}</p>
    </div>
  );
}

export default function PricingPage() {
  // While payments are switched off, paid plans are free to use.
  const launchNote = paymentsEnabled() ? undefined : "Free during launch";
  return (
    <div className="mx-auto box-border flex max-w-[1200px] flex-col gap-8 px-[clamp(16px,4vw,48px)] pt-[clamp(32px,6vw,72px)]">
      <header className="flex max-w-[640px] flex-col gap-3">
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1]">Token reports are free. Takeovers are paid.</h1>
        <p className="body m-0 text-muted">Prices are in USD and paid in USDC on Solana.</p>
      </header>
      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        <Plan
          name="Token report"
          price="Free"
          items={["Full report for any Solana token", "Data confidence score and warnings", "Holder snapshot download", "Shareable report link"]}
          action={
            <Link href="/" className="su-btn su-btn-secondary su-btn-md su-btn-block">
              Check a token
            </Link>
          }
        />
        <Plan
          featured
          name="Takeover pack"
          price="$79"
          unit="once per token"
          note={launchNote}
          items={["Official-links page and share card", "Holder support collection", "Fingerprint recorded on Solana", "Pre-filled requests for 6 listing sites", "PDF evidence report"]}
          action={
            <Link href="/kit/new" className="su-btn su-btn-primary su-btn-md su-btn-block">
              Start your takeover kit
            </Link>
          }
        />
        <Plan
          name="Watchdog"
          price="$24"
          unit="per month"
          note={launchNote}
          items={[
            "Daily check of your links on 6 sites",
            "Alerts when a listing changes",
            "Lookalike tokens, and tokens copying your links",
            "Alerts on your dashboard, by email and on Telegram",
          ]}
          action={
            <Link href="/dashboard?tab=kits" className="su-btn su-btn-secondary su-btn-md su-btn-block">
              Start Watchdog on a kit
            </Link>
          }
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ComingSoon title="Pay with creator fees" text="For pump.fun tokens: share 3% of creator fees with Lithos instead of paying up front. Stop anytime after 90 days." />
        <ComingSoon title="Done for you" text="We prepare and submit every request and follow up with each site. From $490." />
      </div>
      <p className="ck-help">Payment covers preparing your evidence. Listing sites make their own decisions, and we can’t guarantee approval.</p>
    </div>
  );
}
