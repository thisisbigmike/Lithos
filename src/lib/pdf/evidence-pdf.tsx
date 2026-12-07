import "server-only";
import { Document, Font, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { EvidenceReport } from "../evidence";
import { compact, formatDate, formatDateTime, percent, plural, usd } from "../format";
import type { Kit, SupportTotals } from "../kits/model";
import { linkUrl } from "../kits/model";
import type { PackUrls } from "../kits/platforms";
import { LEVEL_ORDER, type Level } from "../levels";

// The evidence report as a PDF for listing-site reviewers. Built-in PDF fonts
// (Helvetica, Courier) so nothing is fetched at render time.

// Keep addresses, hashes and links whole instead of hyphenating them.
Font.registerHyphenationCallback((word) => [word]);

const INK = "#3d3d3d";
const MUTED = "#55575a";
const LINE = "#cfd1d4";
const LEVEL_COLOR: Record<Level, string> = { strong: "#3e5a0e", supports: "#1f5f73", against: "#a1361c", check: "#55575a" };
const LEVEL_LABEL: Record<Level, string> = { strong: "Strong evidence", supports: "Supports the claim", against: "Works against the claim", check: "Needs checking" };
const VERDICT: Record<Level, string> = {
  strong: "Strong evidence the developer left",
  supports: "Some evidence the developer left",
  against: "Mixed evidence: the developer may still be around",
  check: "Not enough evidence yet",
};

// A4 in points. Content is the page width minus the 40pt margins; row values sit
// right of the 130pt key column.
const A4_HEIGHT = 841.89;
const CONTENT_WIDTH = 595.28 - 80;
const VALUE_WIDTH = CONTENT_WIDTH - 130;

// Courier glyphs are all 0.6em wide, so a mono string's width is known before
// layout. Long IDs and links shrink to fit their column (down to 5.5pt, then get
// shortened in the middle) instead of running off the page.
function fitMono(text: string, width: number) {
  const size = Math.min(8.5, (width - 2) / (0.6 * text.length));
  if (size >= 5.5) return { text, size };
  const keep = Math.floor((width - 2) / (0.6 * 5.5)) - 1;
  return { text: `${text.slice(0, keep - 13)}…${text.slice(-12)}`, size: 5.5 };
}

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 10, color: INK, lineHeight: 1.4 },
  brand: { fontFamily: "Helvetica-Bold", fontSize: 11, color: "#4d5a0a" },
  h1: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.2, marginTop: 6, marginBottom: 6 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 13, lineHeight: 1.2, marginTop: 18, marginBottom: 6 },
  muted: { color: MUTED },
  mono: { fontFamily: "Courier", fontSize: 8.5 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE, paddingVertical: 4 },
  key: { width: 130, color: MUTED },
  val: { flex: 1 },
  verdict: { marginTop: 12, padding: 12, borderRadius: 6, color: "#ffffff" },
  verdictTitle: { fontFamily: "Helvetica-Bold", fontSize: 15, lineHeight: 1.25, marginBottom: 4 },
  signal: { marginBottom: 8, paddingLeft: 8, borderLeftWidth: 3 },
  signalTitle: { fontFamily: "Helvetica-Bold" },
  th: { fontFamily: "Helvetica-Bold", color: MUTED, fontSize: 8.5 },
  link: { color: "#1f5f73", textDecoration: "underline" },
  // react-pdf drops fixed elements placed with `bottom`, so this counts from the top.
  footer: { position: "absolute", top: A4_HEIGHT - 36, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: MUTED },
});

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <View style={s.row} wrap={false}>
      <Text style={s.key}>{k}</Text>
      <View style={s.val}>{children}</View>
    </View>
  );
}

// Headings move to the next page rather than sit alone at the bottom of one.
function Heading({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text style={first ? [s.h2, { marginTop: 0 }] : s.h2} minPresenceAhead={48}>
      {children}
    </Text>
  );
}

function Footer() {
  return (
    <View style={s.footer} fixed>
      <Text>Data by CoinGecko API · Solana data via Helius · Evidence, not proof. Not financial or legal advice.</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function Mono({ children, href, width = VALUE_WIDTH }: { children: string; href?: string; width?: number }) {
  const { text, size } = fitMono(children, width);
  return href ? (
    <Link src={href} style={[s.mono, s.link, { fontSize: size }]}>
      {text}
    </Link>
  ) : (
    <Text style={[s.mono, { fontSize: size }]}>{text}</Text>
  );
}

// Link cells render in mono, fitted to the column. Transaction IDs are passed in
// shortened, since a full one would shrink past reading size.
type Cell = string | { text: string; href: string };
const short = (id: string) => (id.length > 20 ? `${id.slice(0, 8)}…${id.slice(-8)}` : id);

function Table({ head, rows, widths }: { head: string[]; rows: Cell[][]; widths: number[] }) {
  return (
    <View>
      <View style={s.row} minPresenceAhead={20}>
        {head.map((h, i) => (
          <Text key={h} style={[s.th, { width: `${widths[i]}%` }]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, j) => (
        <View key={j} style={s.row} wrap={false}>
          {r.map((c, i) => {
            if (typeof c === "string")
              return (
                <Text key={i} style={{ width: `${widths[i]}%` }}>
                  {c}
                </Text>
              );
            const fit = fitMono(c.text, (widths[i] / 100) * CONTENT_WIDTH - 6);
            return (
              <Link key={i} src={c.href} style={[s.mono, s.link, { width: `${widths[i]}%`, fontSize: fit.size }]}>
                {fit.text}
              </Link>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Signals({ report }: { report: EvidenceReport }) {
  const signals = [...report.signals].sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  return (
    <View>
      {signals.map((sig) => (
        <View key={sig.title} style={[s.signal, { borderLeftColor: LEVEL_COLOR[sig.level] }]} wrap={false}>
          <Text style={{ color: LEVEL_COLOR[sig.level], fontSize: 8.5, fontFamily: "Helvetica-Bold" }}>{LEVEL_LABEL[sig.level].toUpperCase()}</Text>
          <Text style={s.signalTitle}>{sig.title}</Text>
          <Text style={s.muted}>{sig.detail}</Text>
          <Text style={[s.muted, { fontSize: 8.5 }]}>Source: {sig.source}</Text>
          {sig.link?.href.startsWith("http") && (
            <Mono href={sig.link.href} width={CONTENT_WIDTH - 11}>
              {sig.link.href}
            </Mono>
          )}
        </View>
      ))}
    </View>
  );
}

export function EvidencePdf({ kit, totals, urls, generatedAt }: { kit: Kit; totals: SupportTotals | null; urls: PackUrls; generatedAt: string }) {
  const { report } = kit;
  const token = report.token;
  const title = `${token?.name ?? "Token"}${token?.symbol ? ` (${token.symbol})` : ""}`;
  const dev = report.developer;
  const snap = report.snapshot;
  const links = (["x", "telegram", "website", "discord"] as const).filter((k) => kit.links[k]);

  return (
    <Document title={`Lithos evidence report: ${title}`} author="Lithos" subject="Community takeover evidence">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>CTO KIT · EVIDENCE REPORT</Text>
        <Text style={s.h1}>{title}</Text>
        <Text style={s.muted}>
          Evidence generated {formatDateTime(report.generatedAt)} · PDF created {formatDateTime(generatedAt)}
        </Text>

        <View style={[s.verdict, { backgroundColor: LEVEL_COLOR[report.verdict] }]}>
          <Text style={s.verdictTitle}>{VERDICT[report.verdict]}</Text>
          <Text>This report shows evidence, not proof. Every fact links to its source so reviewers can check it.</Text>
        </View>

        <Heading>The takeover kit</Heading>
        <Row k="Token address">
          <Mono href={`https://solscan.io/token/${kit.mint}`}>{kit.mint}</Mono>
        </Row>
        <Row k="Kit">
          <Mono>{kit.id}</Mono>
        </Row>
        <Row k="Lead wallet">
          <Mono href={`https://solscan.io/account/${kit.lead}`}>{kit.lead}</Mono>
        </Row>
        {kit.anchorSignature && urls.tx && (
          <Row k="Recorded on Solana">
            <Mono href={urls.tx}>{kit.anchorSignature}</Mono>
            <Text style={s.muted}>{kit.recordedAt ? formatDateTime(kit.recordedAt) : ""}</Text>
          </Row>
        )}
        {kit.packSha256 && (
          <Row k="Pack fingerprint">
            <Mono>{kit.packSha256}</Mono>
          </Row>
        )}
        <Row k="Official links">
          {links.map((k) => (
            <Mono key={k} href={linkUrl(k, kit.links[k]!)}>
              {linkUrl(k, kit.links[k]!)}
            </Mono>
          ))}
        </Row>
        <Row k="Description">
          <Text>{kit.description}</Text>
        </Row>
        {kit.context ? (
          <Row k="Context">
            <Text>{kit.context}</Text>
          </Row>
        ) : null}
        <Row k="Holder support">
          <Text>
            {totals
              ? `${totals.pct !== null ? `${totals.pct}% of supply` : "Share of supply unknown"} · ${plural(totals.signers, "signed wallet")}`
              : "Not counted: this kit has no holder snapshot."}
          </Text>
        </Row>
        <Row k="Online">
          <Mono href={urls.report}>{urls.report}</Mono>
          <Mono href={urls.links}>{urls.links}</Mono>
        </Row>

        <Heading>What we found</Heading>
        <Signals report={report} />
        <Footer />
      </Page>

      {/* The detail starts on its own page. A real page rather than a `break`: react-pdf
          leaves a blank page when a breaking heading lands just past the page end. */}
      <Page size="A4" style={s.page}>
        <Heading first>Developer exit</Heading>
        {dev ? (
          <View>
            <Row k="Developer wallet">
              <Mono href={`https://solscan.io/account/${dev.address}`}>{dev.address}</Mono>
            </Row>
            <Row k="Holding">
              <Text>
                CoinGecko: {dev.holdingPct === null ? "n/a" : `${dev.holdingPct}%`} · Snapshot: {dev.snapshotHoldingPct === null ? "n/a" : percent(dev.snapshotHoldingPct)}
              </Text>
            </Row>
            <Row k="Last activity">
              <Text>
                {dev.lastActivity ? `${formatDateTime(dev.lastActivity.at)} (${dev.daysInactive === 0 ? "the day of the report" : `${plural(dev.daysInactive ?? 0, "day")} before the report`})` : "Unknown"}
              </Text>
              {dev.lastActivity && (
                <Mono href={`https://solscan.io/tx/${dev.lastActivity.signature}`}>{dev.lastActivity.signature}</Mono>
              )}
            </Row>
            <Row k={`Sold in ${dev.lookbackDays} days`}>
              <Text>{dev.walletHistoryChecked ? `${compact(dev.soldAmount)} tokens · ${usd(Math.round(dev.soldUsd))}` : "Not checked"}</Text>
            </Row>
            {dev.sells.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={s.signalTitle} minPresenceAhead={40}>
                  Sales
                </Text>
                <Table
                  head={["Date", "Amount", "USD", "Exchange", "Transaction"]}
                  widths={[16, 14, 12, 14, 44]}
                  rows={dev.sells.map((x) => [formatDate(x.at), compact(x.amount), x.usd === null ? "—" : usd(x.usd), x.dex ?? "—", { text: short(x.tx), href: `https://solscan.io/tx/${x.tx}` }])}
                />
              </View>
            )}
            {dev.transfersOut.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={s.signalTitle} minPresenceAhead={40}>
                  Transfers to other wallets
                </Text>
                <Table
                  head={["Date", "Amount", "Sent to", "Transaction"]}
                  widths={[16, 14, 34, 36]}
                  rows={dev.transfersOut.map((x) => [
                    formatDate(x.at),
                    x.amount === null ? "—" : compact(x.amount),
                    { text: x.to, href: `https://solscan.io/account/${x.to}` },
                    { text: short(x.tx), href: `https://solscan.io/tx/${x.tx}` },
                  ])}
                />
              </View>
            )}
          </View>
        ) : (
          <Text style={s.muted}>CoinGecko lists no developer wallet for this token.</Text>
        )}

        <Heading>Who’s still in control</Heading>
        <Row k="Metadata">
          <Text>
            {!report.metadata
              ? "Not checked"
              : report.metadata.mutable === false
                ? "Locked: nobody can change the name, logo or links."
                : `Changeable by ${report.metadata.updateAuthorities.join(", ") || "an update authority"}`}
          </Text>
        </Row>
        <Row k="Mint authority">
          <Text>{token?.mintAuthority === "no" ? "Off: the supply is fixed." : token?.mintAuthority === "yes" ? "On: more tokens can be created." : "Not checked"}</Text>
        </Row>
        <Row k="Freeze authority">
          <Text>{token?.freezeAuthority === "no" ? "Off" : token?.freezeAuthority === "yes" ? "On" : "Not checked"}</Text>
        </Row>

        <Heading>Holder snapshot</Heading>
        {snap ? (
          <View>
            <Row k="Taken at">
              <Text>{formatDateTime(snap.takenAt)}</Text>
            </Row>
            <Row k="Holders">
              <Text>
                {snap.holderCount.toLocaleString("en-US")} wallets ({snap.accountCount.toLocaleString("en-US")} token accounts){snap.truncated ? " · cut short" : ""}
              </Text>
            </Row>
            <Row k="Fingerprint (SHA-256)">
              <Mono>{snap.sha256}</Mono>
            </Row>
            <View style={{ marginTop: 8 }}>
              <Table
                head={["#", "Wallet", "Amount", "Share", "Label"]}
                widths={[6, 46, 18, 10, 20]}
                rows={snap.top.map((h, i) => [String(i + 1), { text: h.owner, href: `https://solscan.io/account/${h.owner}` }, Number(h.amount).toLocaleString("en-US", { maximumFractionDigits: 0 }), h.pct === null ? "—" : percent(h.pct), h.label ?? ""])}
              />
            </View>
          </View>
        ) : (
          <Text style={s.muted}>No holder snapshot was taken for this report.</Text>
        )}

        <Footer />
      </Page>
    </Document>
  );
}
