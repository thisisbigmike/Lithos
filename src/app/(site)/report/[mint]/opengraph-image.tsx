import { isAddress } from "@solana/kit";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import type { EvidenceReport } from "@/lib/evidence";
import { plural } from "@/lib/format";
import { getEvidenceReport } from "@/lib/report";
import { SAMPLE_REPORT } from "@/lib/sample-report";

// The share card shown when a token report link is posted on X or Telegram:
// price, data confidence and the warning count, so the post says something on its own.
export const alt = `Token report, cross-checked by ${BRAND.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TONE = { High: "#ccff00", Medium: "#00d9ff", Low: "#ff4d2e", "Not enough data": "#e3e5e8" } as const;

function price(n: number | null | undefined): string {
  if (n === null || n === undefined) return "No price";
  return n >= 1 ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `$${n.toPrecision(3)}`;
}

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  let report: EvidenceReport | null = null;
  if (mint === "sample") report = SAMPLE_REPORT;
  else if (isAddress(mint)) report = await getEvidenceReport(mint).catch(() => null);

  const token = report?.token;
  const title = token?.symbol ? `$${token.symbol}` : (token?.name ?? "Solana token report");
  const confidence = report?.confidence;
  const warnings = report?.warnings ?? [];
  const dangers = warnings.filter((w) => w.severity === "danger").length;
  const mismatches = (report?.checks ?? []).filter((c) => c.status === "mismatch").length;
  const chips = report
    ? [
        dangers > 0 ? `${dangers} serious ${dangers === 1 ? "risk" : "risks"}` : "No serious risks found",
        mismatches === 0 ? "Sources agree" : plural(mismatches, "source disagreement"),
        report.verdict === "strong" || report.verdict === "supports" ? "Developer looks gone" : "Developer check included",
      ]
    : ["Price, liquidity and supply cross-checked", "Risk warnings", "Free"];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#000000", color: "#ffffff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 800, color: "#ccff00" }}>{BRAND.name}</div>
          {confidence && (
            <div style={{ display: "flex", padding: "12px 22px", borderRadius: 10, background: TONE[confidence.label], fontSize: 30, fontWeight: 700, color: "#000000" }}>
              {confidence.score === null ? "Not enough data" : `Data confidence ${confidence.score}/100`}
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 48, fontWeight: 700, color: "#e3e5e8" }}>{price(report?.market?.priceUsd)}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
          {chips.map((t) => (
            <div key={t} style={{ display: "flex", padding: "12px 20px", borderRadius: 8, background: "#1a1a1a", fontSize: 26 }}>
              {t}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#c2c5ca" }}>Not financial advice · Data by CoinGecko API</div>
      </div>
    ),
    size,
  );
}
