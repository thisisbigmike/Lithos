import Link from "next/link";
import { SAMPLE_HREF } from "@/lib/brand";
import { AddressForm } from "@/components/address-form";
import { Faq } from "@/components/faq";
import { GlowText, HeroShader, Rise } from "@/components/hero-shader";
import { Icon, type IconName } from "@/components/icon";
import { LevelChip } from "@/components/level";

const SECTION = "mx-auto box-border max-w-[1200px] px-[clamp(16px,4vw,48px)] py-12";

const STEPS = [
  ["Paste the address.", "Any Solana token, from pump.fun launches to blue chips. No wallet, no sign-up."],
  ["See what agrees.", "We pull CoinGecko’s token and pool data and read the chain ourselves, then show every number side by side with a score for how far to trust them."],
  ["Share the report.", "Every report has its own link and share card, so your group chat sees the same checked numbers you do."],
];

const SHOWS: [IconName, string, string][] = [
  ["git-compare", "Data confidence", "Price, liquidity, supply, holders, market cap and authorities, compared across sources. Disagreements are flagged, never hidden."],
  ["triangle-alert", "Risk warnings", "Mint or freeze authority still on, thin liquidity, volume that looks like wash trading, and wallets that hold too much."],
  ["droplets", "Market and pools", "What the token trades at, where, and how much liquidity sits behind each pool."],
  ["wallet", "Developer check", "What the developer wallet still holds, every sale it made, and when it last did anything."],
  ["lock", "Who’s in control", "Whether the token’s name, logo and links can still be changed, and whether anyone can mint more."],
  ["users", "Holder snapshot", "Every holder at one moment, counted on-chain, with a fingerprint that shows the list was never edited."],
];

const AUDIENCE = [
  ["Traders", "Check a token’s real numbers before you buy, in one place instead of five tabs."],
  ["Holders", "Know who still controls your token and whether the developer is selling."],
  ["Takeover leads", "Developer gone? Turn the report into evidence and get the listings updated."],
];

const FAQ: [string, string][] = [
  ["Why do screeners show different numbers for the same token?", "Each one picks its own pools, supply and holder source, and some update slowly. Market cap is often FDV under another name. Lithos shows where the sources disagree so you know which number to doubt."],
  ["What is the data confidence score?", "The share of our cross-checks where the sources agree, from 0 to 100. Authority checks count double, because a wrong “mint authority off” hides the biggest risk a token can carry."],
  ["Is the report free?", "Yes. Paste any Solana token address and get the full report for free."],
  ["Is this financial advice?", "No. Lithos shows what the data says and where it disagrees. A token with no warnings can still go to zero."],
  ["Which tokens are supported?", "Solana tokens, including pump.fun tokens and Token-2022 tokens."],
  ["Where does the data come from?", "Prices, pools and wallet data come from the CoinGecko API. Supply, authorities and holder lists come from the Solana blockchain via Helius."],
  ["What is a takeover kit?", "When a token’s developer abandons it, holders sometimes take over and ask listing sites to show their new links. A takeover kit turns the report into the evidence those sites ask for, records it on Solana and collects holder support."],
  ["Is signing a support message safe?", "Yes. Signing a message is not a transaction. It costs nothing and cannot move your funds. Your wallet shows you the exact text before you sign."],
];

export default function Home() {
  return (
    <>
      <HeroShader>
        <div className="flex w-full max-w-[760px] min-w-0 flex-col items-center gap-6 text-center">
          <Rise delay={0.1}>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] py-0.5 pr-3 pl-0.5 font-mono text-[11px] leading-5 tracking-[0.02em] whitespace-nowrap text-muted no-underline backdrop-blur-md hover:text-ink sm:text-xs"
            >
              <span className="rounded-full bg-accent px-1.5 text-[11px] font-medium text-on-accent">Live</span>
              {/* Short on phones so the pill stays on one line. */}
              <span className="sm:hidden">Data by CoinGecko API</span>
              <span className="hidden sm:inline">Data by CoinGecko API, checked against Solana</span>
            </a>
          </Rise>
          <Rise delay={0.25}>
            <h1 className="m-0 text-[clamp(28px,6.4vw+4px,68px)] leading-[1.02] font-extrabold tracking-[-0.02em] text-balance [font-stretch:112%] drop-shadow-[0_2px_18px_rgba(0,0,0,0.35)]">
              Every Solana token number, <GlowText>checked twice.</GlowText>
            </h1>
          </Rise>
          <Rise delay={0.45} className="flex justify-center">
            <p className="body m-0 max-w-[56ch] text-muted">
              Paste a contract address. Lithos compares CoinGecko, its pools and the Solana blockchain, shows where they disagree, and warns you about the risks
              screeners leave out.
            </p>
          </Rise>
          <Rise delay={0.6} className="w-full max-w-[680px] text-left [&_.ck-help]:justify-center [&_.ck-help]:text-center">
            <AddressForm />
          </Rise>
          <Rise delay={0.75}>
            <ul className="m-0 flex list-none flex-wrap justify-center gap-x-6 gap-y-2 p-0">
              {["Free, no wallet needed", "Every source named", "Not financial advice"].map((t) => (
                <li key={t} className="label flex items-center gap-2 text-muted">
                  <Icon name="check" size={16} className="text-accent" />
                  {t}
                </li>
              ))}
            </ul>
          </Rise>
        </div>
      </HeroShader>

      <section className={SECTION}>
        <div className="su-block su-block-inverse grid min-h-0 gap-x-12 gap-y-6 p-[clamp(24px,4vw,48px)] lg:grid-cols-2">
          <h2 className="heading-1 m-0 text-balance">Five tabs, five different numbers.</h2>
          <p className="body m-0">
            Paste a memecoin into three screeners and you get three market caps, two holder counts and a volume number nobody can explain. Some of it is stale, some
            is FDV dressed up as market cap, and some is bots trading with themselves. You end up guessing which number is real. Lithos stops the guessing: it
            compares the sources and tells you where they agree.
          </p>
        </div>
      </section>

      <section id="how" className={`${SECTION} scroll-mt-[72px]`}>
        <h2 className="heading-1 m-0 mb-8 max-w-[24ch] text-balance">From contract address to checked report in seconds</h2>
        <ol className="m-0 grid list-none gap-4 p-0 lg:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="su-card gap-4">
              <span className="font-mono text-[clamp(30px,2vw+22px,40px)] leading-none font-medium text-muted">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="title m-0">{title}</h3>
              <p className="body m-0 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={SECTION}>
        <h2 className="heading-1 m-0 mb-8">What the report shows</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SHOWS.map(([icon, title, text]) => (
            <div key={title} className="su-card gap-3">
              <Icon name={icon} />
              <h3 className="title m-0">{title}</h3>
              <p className="body m-0 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${SECTION} grid grid-cols-1 items-center gap-x-12 gap-y-8 lg:grid-cols-2`}>
        <div className="flex flex-col gap-4">
          <p className="caption m-0 text-muted">Built to be honest</p>
          <h2 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] text-balance">Disagreements, shown in the open</h2>
          <p className="body m-0 text-muted">
            We don’t average the numbers into one tidy answer. When CoinGecko and the chain disagree, you see both values, the size of the gap and what it usually
            means. Every fact names its source.
          </p>
        </div>
        <div className="ck-card" aria-label="Example of a cross-check that disagrees">
          <LevelChip level="against" label="Disagree" />
          <p className="ck-card-title">Holders</p>
          <ul className="label m-0 flex list-none flex-col gap-1 p-0">
            <li>
              <span className="text-muted">CoinGecko:</span> 2,980
            </li>
            <li>
              <span className="text-muted">On-chain snapshot:</span> 3,412
            </li>
          </ul>
          <p className="ck-card-text">CoinGecko’s holder count is out of date or counts holders differently from the chain.</p>
        </div>
      </section>

      <section className={SECTION}>
        <h2 className="heading-1 m-0 mb-8">Who it’s for</h2>
        <div className="grid gap-x-4 gap-y-6 lg:grid-cols-3">
          {AUDIENCE.map(([title, text]) => (
            <div key={title} className="flex flex-col gap-2 border-t-2 border-ink pt-4">
              <h3 className="title m-0">{title}</h3>
              <p className="body m-0 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="takeover" className={`${SECTION} scroll-mt-[88px]`}>
        <div className="su-block su-block-inverse grid min-h-0 items-center gap-x-12 gap-y-6 p-[clamp(24px,4vw,48px)] lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-4">
            <p className="caption m-0">Takeover kit</p>
            <h2 className="heading-1 m-0 text-balance">Developer gone? Take the token back.</h2>
            <p className="body m-0">
              When the report shows the developer left, your community can take over the listings. The takeover kit turns the report into evidence for CoinGecko, DEX
              Screener, Jupiter and others, records it on Solana, collects holder support and pre-fills each site’s request.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href={SAMPLE_HREF} className="su-btn su-btn-primary su-btn-lg">
              See an example
            </Link>
            <Link href="/pricing" className="su-btn su-btn-secondary su-btn-lg">
              Takeover pricing
            </Link>
          </div>
        </div>
      </section>

      <section id="faq" className={`${SECTION} scroll-mt-[72px]`}>
        <h2 className="heading-1 m-0 mb-8">FAQ</h2>
        <Faq items={FAQ} />
      </section>

      <section className={`${SECTION} pb-0`}>
        <div data-theme="light" className="su-block su-block-accent min-h-0 gap-6 rounded-[var(--radius-lg)] p-[clamp(24px,5vw,56px)]">
          <h2 className="m-0 max-w-[22ch] text-[clamp(24px,4vw+12px,48px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance [font-stretch:112%]">
            Check a token before you trust its numbers.
          </h2>
          <div className="max-w-[760px]">
            <AddressForm showHelp={false} />
          </div>
        </div>
      </section>
    </>
  );
}
