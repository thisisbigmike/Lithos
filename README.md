# Lithos

**Live: [lithos.greazemike.com](https://lithos.greazemike.com)**

Solana token reports that check every number against a second source. *Lithos* is Greek for "stone", as in the touchstone used to test whether gold is real. Paste a contract address and Lithos:

- **Cross-checks the numbers.** Price, total supply, holder count, market cap, mint and freeze authority, and ticker, compared between CoinGecko's token data, CoinGecko's pool data and the Solana blockchain. Each check shows every source's value and whether they agree.
- **Scores data confidence** from 0 to 100: the share of compared checks that agree, with authority checks counted double.
- **Warns about risks** screeners leave out: mint or freeze authority still on, thin liquidity, volume far above liquidity, big volume from few traders (a wash-trading pattern), concentrated holders, brand-new pools, a selling developer and changeable metadata.
- **Checks the developer:** the developer wallet's holding, its sells and transfers of the token, and how long it has been silent on-chain.
- **Takes a holder snapshot:** every holder, as a canonical CSV with a SHA-256 hash.

Every report has a share card for X and Telegram. When the developer looks gone, the report offers the **takeover kit**: evidence packs for community takeovers (CTOs), recorded on Solana, with holder support and pre-filled listing requests. CoinGecko's [CTO update guidelines](https://support.coingecko.com/articles/6109748843-guidelines-for-community-takeover-cto-updates) require "concrete evidence that the original developer is no longer active", and the kit packages exactly that.

The product name lives in `src/lib/brand.ts`. Built for the Long Tail hackathon (CoinGecko API × Superteam).

## How it uses CoinGecko and Solana

| Data | Source |
|---|---|
| Price, FDV, market cap, total liquidity, 24h volume, supply | CoinGecko `GET /onchain/networks/solana/tokens/{mint}` |
| Pools: per-pool price, liquidity, volume, trades and traders, creation date | CoinGecko `GET /onchain/networks/solana/tokens/{mint}/pools` |
| Developer address, developer holding %, holders, mint/freeze authority | CoinGecko `GET /onchain/networks/solana/tokens/{mint}/info` |
| Developer's sells of the token | CoinGecko `GET /onchain/networks/solana/wallets/{dev}/trades?token={mint}` (Analyst plan) |
| Developer's outgoing transfers of the token | CoinGecko `GET /onchain/networks/solana/wallets/{dev}/transfers?token={mint}` (Analyst plan) |
| Holder labels | CoinGecko `GET /onchain/networks/solana/tokens/{mint}/top_holders` (Analyst plan, top 40) |
| Full holder snapshot | Helius DAS `getTokenAccounts` |
| Metadata update authority, supply, mint/freeze authority, on-chain ticker | Helius DAS `getAsset` |
| Developer's last on-chain activity (including SOL) | Solana RPC `getSignaturesForAddress` via `@solana/kit` |

The cross-check rules, score and warnings are pure functions in `src/lib/market.ts` (tested in `market.test.ts`). The price check only uses pools paired with SOL, USDC or USDT that hold at least $1,000 and 2% of all pool liquidity, because pools paired with other memecoins inherit their price noise. Without a Helius key, supply and authorities come from the mint account over plain RPC (`getMintAccount`), so the core checks work with no keys at all; holder counts and the on-chain ticker need Helius.

Without a CoinGecko key the app uses the public GeckoTerminal API, which allows about 30 calls a minute; busy periods then leave some checks as "one source". The hackathon's Analyst key raises that to 500 a minute.

CoinGecko's wallet endpoints cover at most 30 days per request, so the developer history is read in 30-day windows (`CTO_LOOKBACK_DAYS`, default 90).

## Setup

```bash
pnpm install
cp .env.example .env.local   # then add your keys
pnpm dev
```

Open http://localhost:3000 and paste a mint address, or open `/report/sample` for a report with made-up data. The API:

- `GET /api/report/{mint}`: the evidence report as JSON. Add `?stream=1` for newline-delimited JSON: a `step` event per check while it builds, then the `report`. Complete reports are cached in memory for 10 minutes.
- `GET /api/snapshot/{mint}`: a fresh holder snapshot as CSV; the hash is in the `x-snapshot-sha256` header

## Pages

| Route | What it is |
|---|---|
| `/` | Landing page with the address form and FAQ |
| `/report/{mint}` | Live progress while the report builds, then the report: price and confidence, the Checked Buy panel, market stats, warnings, cross-check table, pools, developer check, control, holder snapshot |
| `/report/{mint}/opengraph-image` | 1200×630 share card: ticker, price, data confidence, risk and disagreement counts |
| `/report/sample` | Redirects to the sample: the live report for Claudia (CLAUDIA), set as `SAMPLE_MINT` in `src/lib/brand.ts` |
| `/dashboard?tab=` | The signed-in dashboard: overview, portfolio, watchlist, following (whale feed), buys, kits, settings. `/account` redirects here |
| `/pricing` | Plans and prices |
| `/kit/new?token={mint}&step=1..6` | Takeover kit wizard: connect, links, evidence, support, record, pack |
| `/t/{mint}` | Public official-links page: every recorded claim for the token, side by side when more than one group claims it |
| `/t/{mint}/support?kit={id}` | Holder support page: connect, check the snapshot balance, sign the support message |
| `/t/{mint}/opengraph-image` | 1200×630 share card for X and Telegram |
| `/kit/{id}/pack` | Submission pack: the PDF report, a pre-filled request for each listing site, and status tracking. Read-only for anyone but the lead |

## Takeover kit flow

1. **Connect:** the lead connects a Wallet Standard wallet (Phantom, Solflare, Backpack) and signs a sign-in message. The server checks the ed25519 signature, a one-time nonce, the site origin and the message age, then sets an HTTP-only session cookie. Nothing is ever asked for besides signatures; no field accepts a seed phrase.
2. **Links:** official X, Telegram, website, Discord and logo links plus a short description, validated on the server.
3. **Evidence:** the evidence report frozen into the kit when it started, with optional context for reviewers. It can be refreshed until the kit is recorded.
4. **Support:** the support link and a ready-to-post message. The link opens once the kit is recorded, because recording locks the links every signature refers to.
5. **Record:** the server computes a SHA-256 fingerprint of the kit (canonical JSON of the token, lead, links and evidence summary). The lead's wallet sends one Memo-program transaction carrying it; the server confirms the transaction on-chain (succeeded, paid by the lead, contains the memo) before marking the kit recorded. Recorded kits can't change.
6. **Pack:** opens the submission pack once the kit is recorded. Payments aren't switched on yet, so every recorded kit gets the pack for now.

Every wallet popup is preceded by a dialog that explains what the wallet will show.

Kit API (all JSON, session cookie required except where noted):

- `GET /api/auth/nonce`, `POST /api/auth/verify`, `GET` / `DELETE /api/auth/session`: wallet sign-in
- `GET /api/kits`: the lead's kits as summaries (stage, verdict, support totals, status per listing site, wizard step to resume), most recently updated first
- `GET /api/kits?mint=`, `POST /api/kits { mint }`: the lead's kit for a token, created on first call
- `GET /api/kits/{id}` (public once recorded), `PATCH /api/kits/{id} { links, description, context, refreshReport }`
- `POST /api/kits/{id}/prepare`: fingerprint and memo; `POST /api/kits/{id}/record { signature }`: on-chain check (202 while confirming)
- `GET /api/solana/blockhash`: latest blockhash for the recording chain (no auth)
- `GET /api/kits/{id}/support[?wallet=]`, `POST /api/kits/{id}/support { wallet, message, signature }`: holder support (no auth; the signature is the proof)
- `GET /api/kits/{id}/pdf`: the evidence report as a PDF (public once recorded; drafts only for their lead)
- `PATCH /api/kits/{id}/pack { announcementUrl, platform, status, checks, note }`: the lead's submission tracking, recorded kits only

## Holder support

When a kit starts, the server stores the full holder list behind the report's snapshot (same SHA-256 as the evidence). Once the kit is recorded, holders connect a wallet (no signature needed to connect) and sign a support message that names the token, the official links and the kit. The server rebuilds that exact message from the kit, rejects it if it was edited or is more than 15 minutes old, checks the ed25519 signature, and counts the wallet's balance from the snapshot. One signature counts per wallet per kit, and wallets that weren't in the snapshot can't add weight, so moving tokens between wallets can't inflate support. Support counting needs a holder snapshot, so it needs `HELIUS_API_KEY`.

## Reading a report

Reports are written so anyone can follow them (`src/lib/plain.ts`, tested in `plain.test.ts`):

1. **Our take**: a traffic-light rating (No red flags found / Be careful / High risk / Not enough data) and three to five "In short" sentences: the price and its 24h move, its size and tradable liquidity, how many wallets hold it, how many safety checks pass, and the main concern.
2. **Is it safe to hold?** Eight yes-or-no checks in plain words, problems first: nobody can create more tokens, nobody can freeze your tokens, enough money in the pool to sell, trading looks real, not controlled by a few wallets, the creator isn't sitting on a big bag, the numbers check out, and has some history. Missing data shows as unknown rather than a guess.
3. **Market**, **Can you trust these numbers?**, **Is the creator still around?** and **Who holds it**, each with a one-line explanation. Detail (pools, the full cross-check table, the creator's transactions, who can still change the token) is folded under "Show more" links so the first read stays short.

A sticky section menu jumps between the parts.

## Accounts

The wallet is the primary way to sign in and sign up: **Sign in** in the nav opens the wallet list, connects, and asks for one free signature (no password, no seed phrase). The first sign-in creates the account. Google and email sign-in are planned and will attach to the same account: an account is an id plus a list of identities (`src/lib/account/model.ts`), with wallet as the first kind.

The dashboard (`/dashboard`) is the signed-in home; signing in from the nav lands there, and `/account` redirects to its Settings tab. It has its own app shell, modelled on shadcnstore's "App Dashboard Layout": a sidebar (sections, followed wallets with avatars, the signed-in wallet and sign-out at the bottom) that collapses to an icon rail on desktop and slides in on phones, and a top bar. The public pages live in the `(site)` route group, which adds the pill nav and footer; the dashboard sits outside it. Sections:

- **Overview**: four stat cards (portfolio value, today's change, serious risks, tracked wallets and tokens), a "Where your money is" bar chart of the portfolio by token with risky holdings in red, holdings with allocation bars, whale activity with avatars, the watchlist and recent buys.
- **Portfolio**: every token the wallet holds (Helius `getAssetsByOwner`) with CoinGecko's batch prices, value, 24h change and risk flags: **copycat** of a well-known ticker (USDC, USDT, SOL, BONK, JUP and others) from a different mint, **spam airdrop** (names that point to a website), freeze or mint authority on, thin liquidity, no market price. Issuer-controlled assets (stablecoins, WBTC, cbBTC, WETH, liquid-staking SOL) aren't flagged for their authorities. Unpriced tokens fold under "no market price".
- **Watchlist**: watched tokens with live price, 24h change and liquidity, and a **Buy** link straight to the report's buy panel.
- **Following**: the whale feed (the latest trades of up to 10 followed wallets over 7 days, from CoinGecko's wallet trades endpoint) with each token flagged, "already sold N%" when the wallet has dumped what it bought, and **Copy** on buys, which opens the token's report at the Checked Buy panel. Plus the follow form.
- **Buys**: Checked Buys with what each is worth now, in SOL against what was spent.
- **Kits**: the account's takeover kits.
- **Settings**: default buy amount, sign out.

Each card loads on its own with a skeleton. Dashboard data is cached on the server for a minute per wallet (`src/lib/dashboard-server.ts`); the rules live in `src/lib/dashboard.ts`.

Reading reports and buying never require an account.

API (session cookie required): `GET /api/dashboard/portfolio`, `/watchlist`, `/feed`, `/buys`; `GET` / `PATCH /api/account { settings }`, `GET` / `POST` / `DELETE /api/account/watchlist`, `GET` / `POST` / `DELETE /api/account/follows`, `GET` / `POST /api/account/buys`. Data lives in Postgres tables `accounts`, `identities`, `watchlist`, `follows` and `buys` (run `pnpm db:push`), or `.data/accounts.json` in development.

## Checked Buy

Every live report has a buy panel: pick an amount (0.1, 0.5 or 1 SOL, or your own; the last one is remembered), see a live Jupiter quote, and press **Buy**. Your wallet opens once to approve the swap; if no wallet is connected, the same click connects it first. The panel says exactly what the wallet will ask for, right above the button, so there's no separate explain step.

The report decides what's allowed (`buyGate` in `src/lib/swap.ts`):

- **Blocked** when the token's freeze authority is on (holders could be stopped from selling), when the token can't be read, or when there's no market with liquidity. The server enforces the freeze check again when it builds the swap. Regulated stablecoins (USDC, USDT, PYUSD) keep a freeze authority by design, so they need an acknowledgement instead.
- **One checkbox** for other serious risks (mint authority on, very low liquidity, a large developer holding) and for low data confidence.

How it works: `GET /api/swap/quote?mint=&sol=` returns a live quote; `POST /api/swap/build { mint, sol, user }` gets a fresh Jupiter quote, builds the unsigned transaction with dynamic slippage and priority fees, and returns it only if Jupiter's simulation passes (otherwise a plain reason, such as not enough SOL). The buyer's wallet signs and sends it (`solana:signAndSendTransaction`), and `GET /api/swap/status?sig=` reports when it lands. No funds or keys pass through the server. Swaps run on mainnet only.

A platform fee (`JUPITER_FEE_BPS`) is charged only when `JUPITER_FEE_ACCOUNT` is set to a Jupiter referral token account; it's off by default.

## Submission pack

Once a kit is recorded, `/kit/{id}/pack` turns it into requests the lead can send:

- **PDF report** (`@react-pdf/renderer`, A4): the verdict, the kit and its links, the fingerprint transaction, holder support, every finding with its source link, the developer's sells and transfers, the authorities and the top holders. Listing requests link to it, so it is public once the kit is recorded.
- **One tab per listing site:** CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan and pump.fun. Each shows what the site asks for, its cost, how to submit, a link to its own guide, and the form fields filled in from the kit, each with a Copy button. Evidence fields list every finding with its source, plus links to the report, the PDF and the fingerprint transaction.
- **Tracking:** the lead pastes their verification post on X, ticks a checklist per site and sets its status (not submitted, submitted, approved, rejected). A rejection keeps the reason the site gave and suggests what to strengthen before trying again.

Site requirements are summarized from each site's guide (`src/lib/kits/platforms.ts`) and change over time, so the pack links to every guide. Listing sites make their own decisions; the pack can't guarantee approval.

## Environment

| Variable | Needed for |
|---|---|
| `COINGECKO_API_KEY` | Wallet trades, transfers and top holders (Analyst plan). Without it, token info uses the public GeckoTerminal API |
| `COINGECKO_API_PLAN` | `pro` (default) or `demo` |
| `HELIUS_API_KEY` | Holder snapshot and metadata authorities (free plan works) |
| `SOLANA_RPC_URL` | Optional RPC for last-activity lookups when there is no Helius key |
| `CTO_LOOKBACK_DAYS` | Days of developer history to check, max 365 |
| `DATABASE_URL` | Neon Postgres for saved kits. Required in production; in development kits fall back to `.data/kits.json` |
| `SESSION_SECRET` | Signs the wallet sign-in cookies. Required in production |
| `NEXT_PUBLIC_SOLANA_CHAIN` | `solana:mainnet` (default) or `solana:devnet` to test recording with free devnet SOL |

Keep keys in `.env.local`. It is git-ignored; never commit real keys.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` | Production build |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm db:generate` | Generate SQL migrations from `src/db/schema.ts` |
| `pnpm db:push` | Create or update the tables in the `DATABASE_URL` database |

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · `@solana/kit` · CoinGecko API · Helius · Drizzle ORM + Neon Postgres · Vitest.

The UI uses the Summit design system from the Claude Design handoff: tokens and components in `src/styles/` (`su-*` and `ck-*` classes), Archivo and IBM Plex Mono via `next/font`, Lucide icons in `src/components/icon-paths.ts`. Dark is the default theme; the toggle sets `data-theme` on `<html>` and remembers it in `localStorage`.

Wallets connect through Wallet Standard with `@solana/react` and `@wallet-standard/react`; the memo transaction uses `@solana-program/memo`. The PDF report uses `@react-pdf/renderer` with built-in fonts, so nothing is fetched while it renders. `@noble/curves` is installed but not used yet.

## Roadmap

1. Evidence report: developer exit, authorities, holder snapshot, redesigned landing, report and pricing pages (done)
2. Wallet sign-in, saved kits and the kit wizard, with the pack fingerprint recorded on Solana (done)
3. Public official-links page per token, holder endorsements weighted by snapshot balance, share card (done)
4. Submission pack: PDF report, pre-filled update requests for each listing site, status tracking (done)
5. My kits dashboard (done)
6. Lithos: market data cross-checked between CoinGecko, its pools and the chain, data confidence score, risk warnings, report share card; takeover kit becomes a feature (done)
7. USDC payment for the pack, abandoned-tokens feed and Watchdog

Data by [CoinGecko API](https://www.coingecko.com/en/api).
