import type { Verdict } from "../levels";
import { DESCRIPTION_MIN, type Kit, type SupportTotals } from "./model";
import { PLATFORMS, type PlatformId, type PlatformStatus } from "./platforms";

// Where a kit stands: shared by the kit wizard and the My kits dashboard.

export function linksDone(kit: Kit): boolean {
  return Boolean(kit.links.x || kit.links.telegram) && kit.description.length >= DESCRIPTION_MIN;
}

// The wizard step a lead lands on when they come back to a kit.
export function resumeStep(kit: Kit): number {
  if (kit.status === "recorded") return 6;
  return linksDone(kit) ? 3 : 2;
}

export type PackProgress = {
  // Every listing site, with the status the lead set in the submission pack.
  sites: { id: PlatformId; name: string; status: PlatformStatus }[];
  submitted: number;
  approved: number;
  rejected: number;
};

export function packProgress(kit: Kit): PackProgress {
  // Kits saved before the pack existed have no pack state.
  const tracked = kit.pack?.platforms ?? {};
  const sites = PLATFORMS.map((p) => ({ id: p.id, name: p.name, status: tracked[p.id]?.status ?? ("not-submitted" as const) }));
  const count = (status: PlatformStatus) => sites.filter((s) => s.status === status).length;
  return { sites, submitted: count("submitted"), approved: count("approved"), rejected: count("rejected") };
}

// Draft until recorded on Solana; after that, how far the listing requests got.
export type KitStage = "draft" | "recorded" | "submitted" | "approved";

export function kitStage(kit: Kit, pack: PackProgress): KitStage {
  if (kit.status !== "recorded") return "draft";
  if (pack.approved > 0) return "approved";
  if (pack.submitted + pack.rejected > 0) return "submitted";
  return "recorded";
}

export type KitSummary = {
  id: string;
  mint: string;
  name: string | null;
  symbol: string | null;
  status: Kit["status"];
  stage: KitStage;
  verdict: Verdict;
  resumeStep: number;
  // Null for drafts, and for recorded kits without a holder snapshot: their support can't be counted.
  support: SupportTotals | null;
  pack: PackProgress;
  recordedAt: string | null;
  updatedAt: string;
};

// What the dashboard shows for a kit, without the full evidence report.
export function kitSummary(kit: Kit, support: SupportTotals | null): KitSummary {
  const pack = packProgress(kit);
  const token = kit.report.token;
  return {
    id: kit.id,
    mint: kit.mint,
    name: token?.name ?? null,
    symbol: token?.symbol ?? null,
    status: kit.status,
    stage: kitStage(kit, pack),
    verdict: kit.report.verdict,
    resumeStep: resumeStep(kit),
    support: kit.status === "recorded" ? support : null,
    pack,
    recordedAt: kit.recordedAt,
    updatedAt: kit.updatedAt,
  };
}
