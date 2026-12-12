import { isAddress } from "@solana/kit";

// Checking several tokens at once: 3 for everyone, 10 with a scan pass (or,
// while payments are off, for anyone signed in). Checks run 3 at a time.
export const FREE_SCAN_MAX = 3;
export const PASS_SCAN_MAX = 10;
export const SCAN_CONCURRENCY = 3;

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// Splits pasted text on spaces, commas and new lines. Keeps the order, drops
// repeats, and returns anything that isn't a Solana address separately.
export function parseAddresses(text: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    if (!part) continue;
    const ok = ADDRESS_RE.test(part) && isAddress(part);
    const list = ok ? valid : invalid;
    if (!list.includes(part)) list.push(part);
  }
  return { valid, invalid };
}

// The list of a batch travels in the URL so a report can link back to it.
export function batchParam(mints: string[]): string {
  return mints.join(",");
}

export function readBatch(param: string | string[] | undefined): string[] {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw) return [];
  return parseAddresses(raw.replaceAll(",", " ")).valid.slice(0, PASS_SCAN_MAX);
}
