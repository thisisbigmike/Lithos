import type { Kit, SupportTotals } from "./model";

// The exact text a holder signs to support a recorded kit. The server rebuilds it
// from the kit, so a signature only counts for these links on this kit.

export const SUPPORT_MAX_AGE_MS = 15 * 60 * 1000;

function signedStamp(d: Date): string {
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function supportLinksLine(kit: Kit): string {
  const { x, telegram, website } = kit.links;
  return [x && `x.com/${x}`, telegram && `t.me/${telegram}`, website?.replace(/^https:\/\//, "").replace(/\/$/, "")].filter(Boolean).join(" · ");
}

export function supportMessage(kit: Kit, signedAt: Date): string {
  const token = kit.report.token;
  const name = `${token?.name ?? "this token"}${token?.symbol ? ` (${token.symbol})` : ""}`;
  return [
    `I support the community takeover of ${name}.`,
    `Token: ${kit.mint}`,
    `Official links: ${supportLinksLine(kit)}`,
    `Kit: ${kit.id}`,
    `Signed: ${signedStamp(signedAt)}`,
    "This signature is free and does not move any funds.",
  ].join("\n");
}

// Returns an error string, or null when the message is the one we'd generate for this kit recently.
export function checkSupportMessage(kit: Kit, message: string, now: number): string | null {
  const stamp = /^Signed: (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) UTC$/m.exec(message)?.[1];
  if (!stamp) return "The support message was changed. Try again.";
  const signedAt = new Date(`${stamp.replace(" ", "T")}:00.000Z`);
  if (supportMessage(kit, signedAt) !== message) return "The support message doesn’t match this kit. Reload the page and try again.";
  const age = now - signedAt.getTime();
  if (age > SUPPORT_MAX_AGE_MS || age < -2 * 60 * 1000) return "The support message expired. Reload the page and sign again.";
  return null;
}

export function supportTotals(signers: number, amountRaw: string, supplyRaw: string | null): SupportTotals {
  const amount = BigInt(amountRaw);
  const supply = supplyRaw ? BigInt(supplyRaw) : 0n;
  return { signers, amountRaw, pct: supply > 0n ? Number((amount * 10_000n) / supply) / 100 : null };
}

// Balance of one wallet in a snapshot CSV ("owner,amount_raw,amount" lines).
export function snapshotBalance(csv: string, wallet: string): bigint {
  const line = csv.split("\n").find((l) => l.startsWith(`${wallet},`));
  return line ? BigInt(line.split(",")[1]) : 0n;
}
