# CTO Kit: site content

Copy for every page, from the landing page to error states. Use it with the design prompt in Claude Design, or paste it straight into the app.

**Notes for the designer**
- Text in `{curly braces}` is filled in from live data.
- Prices are test prices to validate with real customers before launch.
- Use one term per thing everywhere: *token address*, *developer wallet*, *metadata*, *holder snapshot*, *fingerprint*, *record on Solana*, *sign a message*, *official links*, *takeover kit*, *listing sites*, *evidence report*.
- Say "evidence", never "proof", for what CTO Kit produces. Never promise that a listing site will approve a request.
- Every screen that shows market or on-chain data shows "Data by CoinGecko API".

---

## 1. Global

**Brand:** CTO Kit
**Tagline:** Evidence for community takeovers.

**Navigation:** How it works · Sample report · Pricing · FAQ · My kits · **Connect wallet**

**Footer**
- Data by CoinGecko API · Solana data via Helius
- CTO Kit shows evidence, not proof. It is not financial or legal advice.
- CTO Kit is not affiliated with CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan or pump.fun.
- Terms · Privacy · Contact · X · Telegram

---

## 2. Landing page

### Hero
**Headline:** Took over a dead token? Show the developer is gone.

**Subheadline:** Paste your token's address. CTO Kit gathers the on-chain evidence listing sites ask for, then helps your community publish its official links.

**Input placeholder:** Paste a Solana token address
**Button:** Get free evidence report
**Below the input:** Free. No wallet needed. Solana tokens only.

**Trust strip:** Data by CoinGecko API · Built on Solana · Every fact links to the blockchain

### The problem
**Heading:** Your token's listings still point to a ghost.

When a developer abandons a token, their old website and social links stay on CoinGecko, DEX Screener and every wallet. New buyers find a dead project. To change that, listing sites want evidence that the developer really left, and proof that holders back the new team. Gathering that by hand takes days of digging through block explorers.

### How it works
**Heading:** From token address to listing request in three steps

1. **Check the evidence.** Paste the token address. In seconds, see whether the developer still holds tokens, when they sold, and how long their wallet has been silent.
2. **Rally your holders.** Publish your official links on one page. Holders sign a free message to show their support, weighted by how much of the token they hold.
3. **Submit with confidence.** Get a ready-to-send pack for each listing site, with every fact linked to the blockchain.

### What the report shows
**Developer exit**
How much the developer still holds, every sale and transfer they made, and the last time their wallet did anything.

**Who's still in control**
Whether the token's name, logo and links can still be changed, and whether anyone can still create new tokens.

**Holder snapshot**
A list of every holder at one moment, with a fingerprint that shows the list was never edited.

### Sample report
**Heading:** See a real report

**Card:** $EXAMPLE · Strong evidence the developer left
- ✓ Developer holds 0% of supply
- ✓ No developer activity for 45 days
- ✓ Developer sold 3 times (about $12,400)
- ⚠ Developer moved tokens to 2 other wallets

**Button:** Open the sample report

### Built to be fair
**Heading:** Evidence, not proof

CTO Kit shows everything the blockchain says, including what works against your takeover, like a developer who was active yesterday. Reviewers trust a report that hides nothing. That's why every fact links to the transaction behind it.

### Who it's for
- **Takeover leads:** build your case and get your listings updated.
- **Holders:** check that a takeover is real before you back it.
- **Listing reviewers:** read a clear, checkable case instead of a pile of screenshots.

### Pricing teaser
**Heading:** Start free. Pay when you're ready to submit.
Evidence reports are free. Submission packs start at $79.
**Button:** See pricing

### FAQ
**What is a community takeover (CTO)?**
When a token's developer abandons it, holders sometimes take over: they start new social channels, keep building, and ask listing sites to show the new links. That's a community takeover.

**Is the evidence report free?**
Yes. Paste any Solana token address and get the full report for free.

**Do I need to connect a wallet?**
Not to read a report. You connect a wallet only to start a takeover kit or to sign support for one.

**Is signing a support message safe?**
Yes. Signing a message is not a transaction. It costs nothing and cannot move your funds. Your wallet will show you the exact text before you sign.

**What is a holder snapshot?**
A list of every wallet that holds the token at one moment, and how much each holds. We use it to count how much of the supply supports the takeover.

**What does "recorded on Solana" mean?**
We create a fingerprint of your evidence pack, a short code that changes if even one character of the pack changes. Recording it on Solana stamps it with a date anyone can check, so nobody can quietly edit the pack later.

**Will CoinGecko or DEX Screener approve my request?**
We can't promise that. Each listing site decides on its own. CTO Kit helps you send complete, checkable evidence, which is what their reviewers ask for.

**Which listing sites does the pack cover?**
CoinGecko, GeckoTerminal, DEX Screener, Jupiter, Solscan and pump.fun.

**What if another group claims the same takeover?**
We show every claim side by side, with its evidence and support. We never pick a winner.

**Which tokens are supported?**
Solana tokens, including pump.fun tokens and Token-2022 tokens.

**Where does the data come from?**
Market and wallet data comes from the CoinGecko API. Holder lists and account details come from the Solana blockchain via Helius.

### Final call to action
**Heading:** Find out what the blockchain says about your token.
**Input placeholder:** Paste a Solana token address
**Button:** Get free evidence report

---

## 3. Building the report

**Heading:** Building your evidence report
**Subtext:** This usually takes 5 to 10 seconds.

**Steps** (each shows a spinner, then a check mark):
1. Reading token info
2. Finding the developer wallet
3. Checking the developer's sales and transfers
4. Looking for recent developer activity
5. Checking who controls the token
6. Taking the holder snapshot

**Tip while waiting:** Listing sites look for three things: the developer left, the community supports the new links, and the evidence is checkable. This report covers the first and the third.

---

## 4. Evidence report

### Header
**Title:** Evidence report for {Token name} ({SYMBOL})
**Meta line:** Token address {short address} · Generated {date, time} UTC
**Buttons:** Share report · Start your takeover kit

### Verdict
| Verdict | Badge | One-line explanation |
|---|---|---|
| Strong | Strong evidence the developer left | The developer holds nothing and has been inactive for over a month. |
| Weak | Some evidence the developer left | Some signs point to an exit, but reviewers may want more. |
| Mixed | Mixed evidence: review the warnings | Some evidence works against your claim. Address it before you submit. |
| Insufficient | Not enough evidence yet | We couldn't check enough to judge. See what's missing below. |

### What we found
**Heading:** What we found
**Level labels** (always shown with an icon, never color alone):
- **Strong evidence:** reviewers usually accept this on its own.
- **Supports your claim:** helpful, but not enough alone.
- **Works against your claim:** expect reviewers to ask about this.
- **Needs checking:** we can't tell yet. Look into it before you submit.

**Signal copy**
| Level | Title | Explanation |
|---|---|---|
| Strong | Developer holds 0% of supply | The developer wallet holds none of the token. |
| Supports | Developer holds {x}% of supply | Less than 1% of supply is left in the developer wallet. |
| Against | Developer still holds {x}% of supply | A developer who still holds a large share may not have left. |
| Strong | No developer activity for {n} days | The developer wallet hasn't sent or received anything since {date}. |
| Supports | No developer activity for {n} days | Inactive for over a week. Some listing sites want a longer silence. |
| Against | Developer wallet active {today / n days ago} | Recent activity weakens a claim that the developer left. |
| Supports | Developer sold {n} times (about ${amount}) | Sales between {first date} and {last date}. |
| Needs checking | Developer moved tokens to {n} other wallets | These wallets may also belong to the developer. Check them before you submit. |
| Supports | Token metadata is locked | Nobody can change the token's name, logo or links. |
| Against | Developer can still change the token's metadata | The developer wallet can still rewrite the token's name, logo and links. |
| Needs checking | Token metadata can still be changed | {wallet} can still change the token's name, logo and links. |
| Against | New tokens can still be created | Someone still holds the power to mint more of this token. |
| Needs checking | Developer wallet not found | CoinGecko doesn't list a developer wallet for this token, so we can't check their exit automatically. |

### Developer exit
**Heading:** Developer exit
**Intro:** Everything the developer wallet did with this token in the last {90} days.

| Label | Helper text |
|---|---|
| Developer wallet | The wallet CoinGecko lists as this token's creator. |
| Holding today | Share of all tokens this wallet still holds. |
| Last activity | The last time this wallet sent or received anything on Solana. |
| Days silent | Days since that last activity. |
| Sold in the last {90} days | Total tokens sold and their value at the time. |

**Sales table columns:** Date · Amount · Value (USD) · Exchange · Transaction
**Transfers table columns:** Date · Amount · Sent to · Transaction
**Empty sales:** No sales found in the last {90} days.
**Empty transfers:** No transfers to other wallets in the last {90} days.

### Who's still in control
**Heading:** Who's still in control
| Label | Helper text |
|---|---|
| Name, logo and links (metadata) | **Locked**: nobody can change them. **Changeable**: {wallet} can still change them. |
| Creating new tokens (mint authority) | **Off**: the supply is fixed. **On**: someone can still create more tokens. |
| Freezing wallets (freeze authority) | **Off**: no one can freeze holders' tokens. **On**: someone can freeze tokens in any wallet. |

### Holder snapshot
**Heading:** Holder snapshot
**Intro:** Every wallet holding {SYMBOL} at {time} UTC.

| Label | Value |
|---|---|
| Holders | {n} wallets ({n} token accounts) |
| Taken at | {date, time} UTC |
| Fingerprint | {hash} |

**Fingerprint helper:** A unique code for this exact list. If anyone changes a single number, the code changes too.
**Top holders table columns:** Wallet · Amount · Share of supply · Label
**Note:** Top holders include liquidity pools and exchanges.
**Button:** Download holder list (CSV)
**Cut short:** This token has more holders than we can list right now. The snapshot covers the first {n} token accounts.

### What's missing
**Heading:** What we couldn't check
- Developer sales and transfers: wallet history isn't available right now.
- Holder snapshot: the holder list isn't available right now.
- Metadata control: account details aren't available right now.
- {Section}: we hit an error. Try again in a minute.

**Button:** Try again

### Next step panel
**Heading:** Ready to take this to the listing sites?
**Text:** Turn this report into a takeover kit: publish your official links, collect holder support and get a ready-to-send pack for every listing site.
**Button:** Start your takeover kit

---

## 5. Create a takeover kit

**Progress labels:** 1 Connect · 2 Links · 3 Evidence · 4 Support · 5 Record · 6 Pack

### Step 1: Connect your wallet
**Heading:** Connect the wallet that will lead this takeover
**Text:** This wallet signs your kit. Holders and reviewers will see it as the takeover lead. You can use a shared multisig wallet for extra trust.
**Before the wallet opens:** CTO Kit will ask your wallet to sign a message to confirm it's yours. Signing is free and cannot move your funds. We never ask for your seed phrase.
**Button:** Connect wallet

### Step 2: Official links
**Heading:** Add your community's official links
**Fields:**
- Website (optional)
- X account
- Telegram group
- Discord (optional)
- New logo (PNG or SVG, square, at least 400 px)
- Short description: *Describe the project under its new community leadership, in two or three sentences.*

**Helper:** Post a message from your new X account that links to your kit page. Listing sites check for it.
**Button:** Continue

### Step 3: Review the evidence
**Heading:** Check your evidence before you share it
**Text:** This is what holders and reviewers will see. You can't edit the evidence, but you can add context.
**Field:** Context for reviewers (optional): *For example, the date the developer's channels went silent, or a link to the announcement that started the takeover.*
**Button:** Looks right, continue

### Step 4: Holder support
**Heading:** Ask holders to back your links
**Text:** Share your support link. Each holder signs a free message, and we count their support by how many tokens they held in the snapshot.
**Support link:** {kit link}/support · Copy link
**Ready-to-post message:**
> We're taking over ${SYMBOL}. If you hold it, show your support with a free signature. No transaction, no fee: {link}

**Meter label:** {x}% of supply supports this takeover
**Button:** Continue (you can keep collecting support later)

### Step 5: Record on Solana
**Heading:** Record your kit's fingerprint on Solana
**Text:** We create a fingerprint of your evidence and links and record it in one Solana transaction. Anyone can then check that your kit hasn't changed since {date}.
**Cost line:** Network fee: less than one cent, paid in SOL from your wallet.
**Before the wallet opens:** Your wallet will show a small transaction with a note (memo) containing the fingerprint. It doesn't send tokens anywhere.
**Button:** Record on Solana
**Success:** Recorded. Transaction {short signature} · View on Solscan

### Step 6: Your submission pack
**Heading:** Your pack is ready
**Text:** Everything each listing site asks for, filled in from your evidence.
**Buttons:** Open submission pack · Download PDF report

### Payment (before the pack unlocks)
**Heading:** Unlock your submission pack
**Text:** One payment covers every listing site for this token.
**Price:** $79, paid in USDC on Solana
**Alternative:** For pump.fun tokens, share 3% of creator fees with CTO Kit instead of paying now.
**Button:** Pay $79 in USDC

---

## 6. Public official-links page

**Heading:** Official links for {Token name} ({SYMBOL})
**Subheading:** Community takeover started {date}, led by {short lead wallet}

**Badges:**
- Fingerprint recorded on Solana · {date}
- {x}% of supply signed support
- Evidence verdict: {verdict}

**Links block:** Website · X · Telegram · Discord
**Impersonator warning:** These are the only official links. Admins will never DM you first or ask for your seed phrase.
**Evidence summary heading:** Why the community took over
**Button:** Read the full evidence report
**Support call to action:** Hold {SYMBOL}? Add your support. Free signature, no transaction.
**Share card text:** Official links for ${SYMBOL}, backed by {x}% of supply. Checked on-chain by CTO Kit.

**If a rival claim exists:** Another group also claims this takeover. Compare both claims and their evidence below. CTO Kit doesn't choose sides.

---

## 7. Holder support page

**Heading:** Support the {SYMBOL} takeover
**Text:** Sign a free message to show you back the community's official links. Your support counts by how many tokens you held in the snapshot on {date}.

**Safety box:**
- Signing a message is not a transaction.
- It costs nothing and cannot move your funds.
- Your wallet will show you the exact text before you sign.
- We never ask for your seed phrase.

**Button:** Connect wallet
**Balance check:** Your wallet held {amount} {SYMBOL} ({x}% of supply) in the snapshot.
**Not in snapshot:** This wallet didn't hold {SYMBOL} when the snapshot was taken, so its support can't be counted. You can still share the page.
**Button:** Sign support message

**Message the wallet shows:**
> I support the community takeover of {Token name} ({SYMBOL}).
> Token: {token address}
> Official links: {X} · {Telegram} · {website}
> Kit: {kit id}
> Signed: {date, time} UTC
> This signature is free and does not move any funds.

**Success heading:** Thanks, your support is counted.
**Success text:** {x}% of supply now supports this takeover.
**Button:** Share on X

**Already signed:** You've already supported this takeover on {date}.

---

## 8. Submission pack

**Heading:** Submission pack for {SYMBOL}
**Intro:** One tab per listing site. Copy each field into their form, tick it off, then track the result here.

**Tabs:** CoinGecko · GeckoTerminal · DEX Screener · Jupiter · Solscan · pump.fun

**Per tab**
- **What they ask for:** {platform's requirements in plain English}
- **Where to submit:** {link to the platform's form}
- **Fields to copy:** each field with a Copy button
- **Checklist:**
  - Verification post published on your new X account
  - New logo uploaded
  - Evidence report link added
  - Fingerprint transaction link added
- **Status:** Not submitted · Submitted on {date} · Approved · Rejected
- **If rejected:** Add the reason they gave. We'll show what to strengthen before you try again.

**CoinGecko tab intro:** CoinGecko's takeover form asks for evidence that the developer is inactive, any evidence of malicious behavior, and a post from your new official account showing community support. Choose "Community Takeover (CTO)" as the update type.

**Download:** Download PDF report

---

## 9. Watchdog

**Heading:** Watchdog for {SYMBOL}
**Intro:** We check your listings every day and alert you when something changes.

**Table columns:** Listing site · Links shown today · Matches your official links? · Last checked
**Status labels:** Matches · Different links · Not listed

**Alerts feed examples:**
- DEX Screener changed the X link for {SYMBOL} on {date}.
- A new token named "{name}" copies your logo and name. {View it}
- CoinGecko now shows your official Telegram.

**Alert settings:** Email · Telegram bot
**Empty state:** No changes yet. We'll tell you the moment a listing changes.

---

## 10. Pricing

**Heading:** Start free. Pay when you're ready to submit.

| Plan | Price | What you get |
|---|---|---|
| Evidence report | Free | Full evidence report for any Solana token · Holder snapshot download · Shareable report link |
| Submission pack | $79 per token, one time | Everything in Free · Official-links page · Holder support collection · Fingerprint recorded on Solana · Pre-filled requests for 6 listing sites · PDF report |
| Watchdog | $24 per month | Daily checks on every listing · Change and impersonator alerts · Updated snapshots |
| Done for you | From $199 | We prepare and submit everything with you |

**Creator-fee option:** Running a pump.fun token? Share 3% of creator fees with CTO Kit instead of paying upfront.
**Payment line:** Pay in USDC on Solana.
**Note:** Payment covers preparing your evidence. Listing sites make their own decisions, and we can't guarantee approval.

---

## 11. My kits

**Heading:** My takeover kits
**Signed out:** Connect your wallet to see your kits. "Each kit belongs to the wallet that started it. Your wallet signs a message to confirm it’s yours. Signing is free and can’t move your funds." Button: Connect wallet
**Each kit card:** Token · Status · Verdict · Next step · Holder support · Listing requests · Recorded and updated dates
**Status labels:** Draft · Recorded on Solana · Submitted · Approved
**Next steps:** Next: add your community’s official links. · Next: check your evidence, then record the kit on Solana. · Next: collect holder support, then send your request to each listing site. · Waiting for replies. Mark each one in your pack.
**Buttons:** Continue kit · Evidence report (drafts) · Open submission pack · Official-links page · Copy support link (recorded) · New kit
**Empty state:** No kits yet. Start with a free evidence report.
**Button:** Check a token

---

## 12. Errors and edge states

| Situation | Heading | Text | Button |
|---|---|---|---|
| Invalid address | That doesn't look like a Solana token address | Token addresses are 32 to 44 letters and numbers. Copy it from Solscan, DEX Screener or your wallet. | Try again |
| Token not found | We couldn't find this token | It may be brand new or not traded yet. Check the address and try again in a few minutes. | Try again |
| Developer not identified | We couldn't identify the developer wallet | You can still take a holder snapshot and collect support. Add the developer wallet yourself if you know it. | Add developer wallet |
| Rival claim | Another group claims this takeover | Both claims are shown side by side with their evidence and support. | Compare claims |
| Rate limited | We're getting a lot of requests | Please wait a minute and try again. | Try again |
| Partial data | Some checks didn't finish | Your report is incomplete. See "What we couldn't check" below. | Retry missing checks |
| Wallet rejected | You cancelled the request in your wallet | Nothing was signed or sent. | Try again |
| Wrong network | Your wallet is on the wrong network | Switch your wallet to Solana mainnet. | Try again |
| Page not found | This page doesn't exist | The link may be old or mistyped. | Go home |

---

## 13. Glossary (tooltips)

| Term | One-line explanation |
|---|---|
| Token address | The token's unique ID on Solana. Every copy of the token shares it. |
| Developer wallet | The wallet that created the token, as listed by CoinGecko. |
| Metadata | The token's name, symbol, logo and links stored on-chain. |
| Update authority | The wallet allowed to change the token's metadata. |
| Mint authority | The wallet allowed to create new tokens. |
| Freeze authority | The wallet allowed to freeze tokens in other wallets. |
| Holder snapshot | A list of every holder and their balance at one moment. |
| Fingerprint (hash) | A short code that changes completely if the data changes even slightly. |
| Recorded on Solana | The fingerprint saved in a Solana transaction, with a date anyone can check. |
| Sign a message | Approving a text with your wallet. It proves you own the wallet and moves no funds. |
| Liquidity pool | A shared pot of tokens that makes trading possible. It often shows up as a top holder. |
| Community takeover (CTO) | When holders keep a token going after the developer abandons it. |

---

## 14. Share and announcement templates

**X post (after recording on Solana):**
> ${SYMBOL} is community-run. Our official links are now backed by on-chain evidence and {x}% of supply. Check it yourself: {kit link}

**Telegram announcement:**
> Official update: our takeover kit is live. It shows the developer's exit on-chain and lists our only official links. Hold ${SYMBOL}? Add your support with a free signature (no transaction, no fee): {support link}

**Share card for the report:**
> {Token name}: {verdict}. Evidence report by CTO Kit. Data by CoinGecko API.
