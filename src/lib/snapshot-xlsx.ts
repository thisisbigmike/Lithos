import "server-only";
import writeXlsxFile, { type Row } from "write-excel-file/node";
import { BRAND } from "./brand";
import type { Holder } from "./snapshot";
import { formatUnits } from "./snapshot";

// A formatted spreadsheet of a holder snapshot, for reading and sharing. The
// canonical record is still the CSV: this file names that CSV's SHA-256 so the
// two can be matched.

export type SnapshotSheetInput = {
  mint: string;
  name: string | null;
  symbol: string | null;
  decimals: number;
  // Total supply in raw units; the holders' sum when the chain didn't say.
  supply: bigint | null;
  holders: Holder[];
  takenAt: Date;
  csvSha256: string;
  truncated: boolean;
};

// Summit colours: black header with lime text, light stripes, muted notes.
const INK = "#000000";
const LIME = "#ccff00";
const MUTED = "#3b3e45";
const STRIPE = "#efefef";
const MONO = "Consolas";

// Share of supply as a fraction (Excel formats it as a percentage), to six
// significant places without float overflow on large supplies.
function share(part: bigint, total: bigint): number {
  if (total <= 0n) return 0;
  return Number((part * 100_000_000n) / total) / 100_000_000;
}

export function snapshotRows(input: SnapshotSheetInput): Row[] {
  const total = input.supply ?? input.holders.reduce((sum, h) => sum + h.amount, 0n);
  const label = [input.symbol, input.name && input.name !== input.symbol ? `(${input.name})` : null].filter(Boolean).join(" ");
  const taken = input.takenAt.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const note = (value: string) => [{ value, columnSpan: 6, textColor: MUTED }];

  const rows: Row[] = [
    [{ value: `${BRAND.name} holder snapshot · ${label || input.mint}`, columnSpan: 6, fontWeight: "bold", fontSize: 16 }],
    note(`Mint ${input.mint}`),
    note(
      `Taken ${taken} · ${input.holders.length.toLocaleString("en-US")} holders · supply ${Number(formatUnits(total, input.decimals)).toLocaleString("en-US", { maximumFractionDigits: 2 })}`,
    ),
    note(`SHA-256 of the canonical CSV: ${input.csvSha256}`),
    note(
      input.truncated
        ? "This token has more holders than one snapshot reads, so the smallest holders are missing."
        : "Every wallet holding the token at the time of the snapshot. Pools and exchanges appear as holders too.",
    ),
    [],
    ["Rank", "Wallet", "Tokens", "% of supply", "Running %", "Explorer"].map((value, i) => ({
      value,
      fontWeight: "bold" as const,
      textColor: LIME,
      backgroundColor: INK,
      align: i === 0 ? ("center" as const) : i >= 2 && i <= 4 ? ("right" as const) : ("left" as const),
    })),
  ];

  let running = 0n;
  input.holders.forEach((h, i) => {
    running += h.amount;
    const stripe = i % 2 === 1 ? { backgroundColor: STRIPE } : {};
    rows.push([
      { value: i + 1, type: Number, align: "center", ...stripe },
      { value: h.owner, type: String, fontFamily: MONO, ...stripe },
      { value: Number(formatUnits(h.amount, input.decimals)), type: Number, format: "#,##0.00", ...stripe },
      { value: share(h.amount, total), type: Number, format: "0.00%", ...stripe },
      { value: share(running, total), type: Number, format: "0.00%", textColor: MUTED, ...stripe },
      {
        value: `HYPERLINK("https://solscan.io/account/${h.owner}","View on Solscan")`,
        type: "Formula",
        textColor: "#2a7a00",
        ...stripe,
      },
    ]);
  });
  return rows;
}

export const HEADER_ROWS = 7;

export async function snapshotXlsx(input: SnapshotSheetInput): Promise<Buffer> {
  return writeXlsxFile(snapshotRows(input), {
    sheet: "Holders",
    stickyRowsCount: HEADER_ROWS,
    columns: [{ width: 7 }, { width: 52 }, { width: 20 }, { width: 13 }, { width: 12 }, { width: 18 }],
    orientation: "landscape",
    showGridLines: false,
  }, { fontFamily: "Arial", fontSize: 11 }).toBuffer();
}
