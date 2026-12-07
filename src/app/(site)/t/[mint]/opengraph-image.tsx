import { isAddress } from "@solana/kit";
import { ImageResponse } from "next/og";
import { VERDICT_META } from "@/components/verdict";
import { claimsFor } from "@/lib/kits/claims";

// The share card shown when an official-links page is posted on X or Telegram.
export const alt = "Official links, checked on-chain by Lithos";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const claims = isAddress(mint) ? await claimsFor(mint) : [];
  const claim = claims[0];
  const symbol = claim?.kit.report.token?.symbol ?? claim?.kit.report.token?.name;
  const title = claim && symbol ? `Official links for $${symbol}` : "Community takeover evidence";
  const chips = claim
    ? [
        claims.length > 1 ? `${claims.length} groups claim this token` : VERDICT_META[claim.kit.report.verdict].title,
        claim.totals.pct !== null ? `${claim.totals.pct}% of supply supports` : `${claim.totals.signers} holders signed`,
        "Recorded on Solana",
      ]
    : ["Developer exit", "Holder snapshot", "Who controls the token"];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#000000", color: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 800, color: "#ccff00" }}>Lithos</div>
        <div style={{ display: "flex", fontSize: 80, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
          {chips.map((t) => (
            <div key={t} style={{ display: "flex", padding: "12px 20px", borderRadius: 8, background: "#1a1a1a", fontSize: 26 }}>
              {t}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#c2c5ca" }}>Evidence, not proof · Data by CoinGecko API</div>
      </div>
    ),
    size,
  );
}
