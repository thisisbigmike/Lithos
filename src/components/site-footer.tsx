import Link from "next/link";
import { BRAND, SAMPLE_HREF } from "@/lib/brand";
import { LithosMark } from "./lithos-mark";

// Two panels, after SolaceUI's "Footer Section 4": a brand panel in the accent
// color and a card with the link groups and the legal notes.

const GROUPS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/#check", label: "Check a token" },
      { href: SAMPLE_HREF, label: "Sample report" },
      { href: "/#how", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: BRAND.kitName,
    links: [
      { href: "/#takeover", label: "About takeovers" },
      { href: "/kit/new", label: "Start a kit" },
      { href: "/dashboard?tab=kits", label: "My kits" },
    ],
  },
  {
    title: "Data",
    links: [
      { href: "/#faq", label: "FAQ" },
      { href: "https://www.coingecko.com/en/api", label: "CoinGecko API", external: true },
      { href: "https://www.helius.dev", label: "Helius", external: true },
    ],
  },
];

const LINK = "body text-muted no-underline hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

export function SiteFooter() {
  return (
    <footer className="mt-16 px-[clamp(12px,3vw,32px)] pb-6">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 md:flex-row">
        <div className="relative flex min-h-[240px] flex-col justify-between gap-8 overflow-hidden rounded-[var(--radius-lg)] bg-accent p-[clamp(24px,4vw,40px)] text-on-accent md:min-h-[360px] md:w-1/3">
          {/* Paper grain over the accent fill. */}
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-25 mix-blend-multiply" xmlns="http://www.w3.org/2000/svg">
            <filter id="footer-grain">
              <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="4" stitchTiles="stitch" />
            </filter>
            <rect width="100%" height="100%" filter="url(#footer-grain)" />
          </svg>
          <Link href="/" className="group su-wordmark su-wordmark-md relative flex items-center gap-2 self-start text-on-accent no-underline">
            <LithosMark size={34} />
            {BRAND.name}
          </Link>
          <div className="relative flex flex-col gap-4">
            <p className="m-0 text-[clamp(22px,2.4vw,28px)] leading-tight font-extrabold tracking-[-0.01em] text-balance [font-stretch:112%]">
              Every Solana token number, checked twice.
            </p>
            <p className="label m-0">
              Data by{" "}
              <a className="text-on-accent underline underline-offset-[3px]" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
                CoinGecko API
              </a>{" "}
              · Solana data via Helius
            </p>
            <p className="caption m-0">© 2026 {BRAND.name}</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-10 rounded-[var(--radius-lg)] border border-line bg-raised p-[clamp(24px,4vw,40px)]">
          <nav aria-label="Footer" className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-x-6 gap-y-8">
            {GROUPS.map((g) => (
              <div key={g.title} className="flex min-w-0 flex-col gap-3">
                <h2 className="title m-0">{g.title}</h2>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      {l.external ? (
                        <a href={l.href} className={LINK} target="_blank" rel="noopener noreferrer">
                          {l.label}
                        </a>
                      ) : (
                        <Link href={l.href} className={LINK}>
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="flex flex-col gap-2 border-t border-line pt-6">
            <p className="ck-help m-0">
              {BRAND.name} shows what the data says and where sources disagree. It is not financial or legal advice.
            </p>
            <p className="ck-help m-0">{BRAND.name} is not affiliated with CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan or pump.fun.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
