import type { TokenAccount } from "./helius";

export type Holder = { owner: string; amount: bigint };

// One wallet can own several token accounts for the same mint.
export function aggregateByOwner(accounts: TokenAccount[]): Holder[] {
  const totals = new Map<string, bigint>();
  for (const { owner, amount } of accounts) {
    if (amount <= 0n) continue;
    totals.set(owner, (totals.get(owner) ?? 0n) + amount);
  }
  return [...totals]
    .map(([owner, amount]) => ({ owner, amount }))
    .sort((a, b) => (a.amount === b.amount ? a.owner.localeCompare(b.owner) : a.amount > b.amount ? -1 : 1));
}

export function formatUnits(raw: bigint, decimals: number): string {
  if (decimals <= 0) return raw.toString();
  const negative = raw < 0n;
  const digits = (negative ? -raw : raw).toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

// Canonical CSV: sorted by amount, then owner, so the same holder set always
// hashes to the same value.
export function snapshotCsv(holders: Holder[], decimals: number): string {
  const lines = ["owner,amount_raw,amount"];
  for (const h of holders) lines.push(`${h.owner},${h.amount},${formatUnits(h.amount, decimals)}`);
  return lines.join("\n") + "\n";
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Share of supply in percent, to two decimals, computed without float overflow.
export function percentOf(part: bigint, total: bigint): number {
  if (total <= 0n) return 0;
  return Number((part * 10_000n) / total) / 100;
}
