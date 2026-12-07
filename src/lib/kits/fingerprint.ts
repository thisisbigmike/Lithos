import { sha256Hex } from "../snapshot";
import type { Kit } from "./model";

// The fingerprint covers everything a reviewer relies on: the token, the lead,
// the official links and the evidence summary. Changing any of it changes the hash.

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

// JSON with object keys sorted at every level, so the same content always hashes the same.
export function canonicalJson(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function packContent(kit: Kit): Json {
  const { report } = kit;
  return {
    version: 1,
    kit: kit.id,
    token: kit.mint,
    lead: kit.lead,
    links: { ...kit.links },
    description: kit.description,
    context: kit.context,
    evidence: {
      generatedAt: report.generatedAt,
      verdict: report.verdict,
      developer: report.developer?.address ?? null,
      signals: report.signals.map((s) => ({ level: s.level, title: s.title })),
      snapshot: report.snapshot
        ? { sha256: report.snapshot.sha256, takenAt: report.snapshot.takenAt, holders: report.snapshot.holderCount }
        : null,
    },
  };
}

export async function packFingerprint(kit: Kit): Promise<string> {
  return sha256Hex(canonicalJson(packContent(kit)));
}

// The memo recorded on Solana. Short and readable in any explorer.
export function memoFor(kit: Kit, sha256: string): string {
  return `Lithos v1 | token ${kit.mint} | kit ${kit.id} | pack ${sha256}`;
}
